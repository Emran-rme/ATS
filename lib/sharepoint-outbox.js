import 'server-only';
import { db } from './db';
import { sharePointDigest, sharePointRequest, sharePointSite, sharePointWrite } from './sharepoint-write';
import { hollandPdf } from './holland-pdf';
import { assessmentPdf } from './assessment-pdf';
import { assessmentProfileId, assessmentTitles, uploadAssessmentDocument } from './assessment-document.mjs';
import PDFDocument from 'pdfkit';
import bidiFactory from 'bidi-js';
import path from 'node:path';
import { XMLParser } from 'fast-xml-parser';

const profiles = "_api/web/lists(guid'49c76ff5-fd43-4871-b6f1-9d04fd644a9a')";
const exams = "_api/web/lists(guid'ebb8c171-b84a-4eef-b5c3-b607a486fe42')";
let running = false;

function identifier(value) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1) throw new Error('Invalid SharePoint identifier');
  return number;
}

function odata(value) {
  return String(value).replace(/'/g, "''");
}

function collection(response, message) {
  const items = response?.d?.results ?? response?.value ?? (Array.isArray(response?.d) ? response.d : undefined);
  if (!Array.isArray(items)) throw new Error(message);
  return items;
}

async function findOrCreateProfile(userId, payload, digest) {
  const phone = normalizePhone(payload.phone);
  const variants = [...new Set([phone, payload.phone.trim(), '+98' + phone.slice(1), '0098' + phone.slice(1)])];
  const query = new URLSearchParams({ '$select': 'Id,Phone', '$filter': variants.map(value => "Phone eq '" + odata(value) + "'").join(' or '), '$top': '2' });
  const prior = await sharePointRequest(profiles + '/items?' + query);
  const matches = collection(prior, 'Invalid profile search response');
  if (matches.length > 1) {
    const error = new Error('Multiple profiles match mobile');
    error.profileIds = matches.map(item => Number(item.Id)).filter(id => Number.isSafeInteger(id) && id > 0);
    throw error;
  }
  const existing = matches[0];
  if (existing) return { id: identifier(existing.Id), phone: existing.Phone };
  if (await db.prepare('SELECT 1 FROM sharepoint_profile_creation WHERE user_id=?').get(userId)) throw new Error('Profile creation requires reconciliation');
  await db.prepare('INSERT INTO sharepoint_profile_creation(user_id) VALUES(?)').run(userId);
  const created = await sharePointWrite(profiles + '/items', { __metadata: { type: 'SP.Data.CandidateProfileListItem' }, Title: String(payload.jobId), CandidateName: payload.name, Email: payload.email, Phone: phone, JobTitle: payload.title, Skills: payload.skills, ...(payload.birthdate ? { BirthDate: payload.birthdate } : {}) }, digest);
  const profileId = identifier(created.d?.Id ?? created.Id);
  return { id: profileId, phone };
}

function normalizePhone(value) {
  const digits = String(value || '').replace(/[۰-۹]/g, char => String(char.charCodeAt(0) - 1776)).replace(/[٠-٩]/g, char => String(char.charCodeAt(0) - 1632)).replace(/[\s()-]/g, '').replace(/^(?:\+98|0098)/, '0');
  if (!/^09\d{9}$/.test(digits)) throw new Error('Invalid mobile number');
  return digits;
}

function xml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
}

async function resumePdf(payload) {
  if (payload.resumeData) {
    const match = /^data:application\/pdf;base64,([A-Za-z0-9+/=]+)$/.exec(payload.resumeData);
    if (!match) throw new Error('Invalid resume data');
    return Buffer.from(match[1], 'base64');
  }
  const bidi = bidiFactory();
  const visual = value => { const text = String(value || ''); return bidi.getReorderedString(text, bidi.getEmbeddingLevels(text)).replace(/[\u0600-\u06ff]+/gu, word => Array.from(word).reverse().join('')); };
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  const chunks = [];
  doc.on('data', chunk => chunks.push(chunk));
  const complete = new Promise((resolve, reject) => { doc.on('end', () => resolve(Buffer.concat(chunks))); doc.on('error', reject); });
  doc.registerFont('Persian', path.join(process.cwd(), 'app/fonts/KalamehWeb-Regular.ttf'));
  doc.font('Persian').fontSize(12);
  for (const [label, value] of [['نام', payload.name], ['ایمیل', payload.email], ['شماره تماس', payload.phone], ['عنوان شغلی', payload.title], ['تحصیلات', payload.education], ['سوابق شغلی', payload.experience], ['مهارت‌ها', payload.skills], ['مدارک', payload.certificates], ['درباره کارجو', payload.about]]) if (value) doc.text(visual(label + ': ' + value), { align: 'right' }).moveDown();
  doc.end();
  return complete;
}

async function findResume(fileName, payload, profile) {
  const query = new URLSearchParams({ '$select': 'Id,FileLeafRef,FileRef,Mobile,RID', '$filter': "FileLeafRef eq '" + odata(fileName) + "'", '$top': '2' });
  const list = "_api/web/lists(guid'148f756c-9a3d-4f90-8b07-f4192c6dfdca')";
  const found = await sharePointRequest(list + '/items?' + query);
  const files = collection(found, 'Invalid resume search response');
  if (files.length > 1) throw new Error('Resume requires reconciliation');
  if (!files.length) return null;
  const file = files[0];
  const expectedPath = new URL(sharePointSite()).pathname.replace(/\/$/, '') + '/ResumesLib/' + fileName;
  if (file.Mobile !== profile.phone || String(file.RID) !== String(payload.jobId) || file.FileRef !== expectedPath) throw new Error('Resume requires reconciliation');
  return { id: identifier(file.Id), url: file.FileRef };
}

async function uploadResume(entry, payload, profile) {
  const fileName = 'ats-job-' + identifier(payload.jobId) + '-application-' + identifier(entry.application_id) + '.pdf';
  const existing = await findResume(fileName, payload, profile);
  if (existing) return existing;
  const destination = sharePointSite() + '/ResumesLib/' + fileName;
  const fields = [['Mobile', 'Mobile', '3a9aa044-c6fd-4ee0-a2a0-7443f445a457', profile.phone], ['RID', 'کد درخواست جذب', '728f755e-94bf-4724-b55d-6911fc472cbe', payload.jobId]].map(([name, display, id, value]) => `<FieldInformation Type="Text" Id="${id}" DisplayName="${xml(display)}" InternalName="${name}" Value="${xml(value)}"/>`).join('');
  const body = `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><CopyIntoItems xmlns="http://schemas.microsoft.com/sharepoint/soap/"><SourceUrl>${xml(destination)}</SourceUrl><DestinationUrls><string>${xml(destination)}</string></DestinationUrls><Fields>${fields}</Fields><Stream>${(await resumePdf(payload)).toString('base64')}</Stream></CopyIntoItems></soap:Body></soap:Envelope>`;
  const response = await sharePointRequest('_vti_bin/Copy.asmx', { soap: true, method: 'POST', body: Buffer.from(body), headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: '"http://schemas.microsoft.com/sharepoint/soap/CopyIntoItems"' } });
  const parsed = new XMLParser({ ignoreAttributes: false, removeNSPrefix: true }).parse(response);
  const result = parsed?.Envelope?.Body?.CopyIntoItemsResponse;
  if (String(result?.CopyIntoItemsResult) !== '0' || result?.Results?.CopyResult?.['@_ErrorCode'] !== 'Success') throw new Error('SharePoint copy failed');
  const uploaded = await findResume(fileName, payload, profile);
  if (!uploaded) throw new Error('Uploaded resume not found');
  return uploaded;
}

async function syncApplication(entry) {
  let stage = 'payload';
  try {
    const payload = JSON.parse(entry.payload);
    stage = 'digest';
    const digest = await sharePointDigest();
    stage = 'profile';
    const profile = await findOrCreateProfile(entry.user_id, payload, digest);
    if (payload.assessment) {
      stage = 'assessment';
      await syncAssessment(entry, payload, profile.id, digest);
    }
    stage = 'resume';
    const resume = await uploadResume(entry, payload, profile);
    stage = 'profile_resume';
    if (!await db.prepare("SELECT 1 FROM sharepoint_outbox WHERE user_id=? AND application_id>? AND status='sent' LIMIT 1").get(entry.user_id, entry.application_id)) {
      await sharePointWrite(profiles + '/items(' + profile.id + ')', { __metadata: { type: 'SP.Data.CandidateProfileListItem' }, ResumeLibID: String(resume.id), ResumeURL: resume.url }, digest, true);
    }
  } catch (error) {
    error.syncStage = stage;
    throw error;
  }
}

async function syncAssessment(entry, payload, profileId, digest) {
  const title = 'ATS application ' + identifier(entry.application_id) + ' - Holland';
  const query = new URLSearchParams({ '$select': 'Id', '$filter': "Title eq '" + odata(title) + "'", '$top': '2' });
  const found = await sharePointRequest(exams + '/items?' + query);
  const assessments = collection(found, 'Invalid assessment search response');
  if (assessments.length > 1) throw new Error('Assessment requires reconciliation');
  let examId = assessments[0]?.Id;
  if (!examId) {
    const created = await sharePointWrite(exams + '/items', { __metadata: { type: 'SP.Data.ExamsListItem' }, Title: title, CandidateName: payload.name, ExamDate: new Date(payload.assessment.completed_at).toISOString() }, digest);
    examId = created.d?.Id ?? created.Id;
  }
  examId = identifier(examId);
  const fileName = 'ats-holland-application-' + identifier(entry.application_id) + '.pdf';
  const existing = await sharePointRequest(exams + '/items(' + examId + ')/AttachmentFiles?$select=FileName');
  const attachments = collection(existing, 'Invalid assessment attachments');
  if (!attachments.some(file => file.FileName === fileName)) {
    const pdf = await hollandPdf(payload, profileId);
    try {
      await sharePointRequest(exams + '/items(' + examId + ")/AttachmentFiles/add(FileName='" + odata(fileName) + "')", { method: 'POST', body: pdf, headers: { 'Content-Type': 'application/pdf', 'X-RequestDigest': digest } });
    } catch (error) { if (error.status !== 409) throw error; }
  }
}

async function syncApplicationAssessment(entry) {
  const digest = await sharePointDigest();
  const title = 'ATS application ' + identifier(entry.application_id) + ' - ' + entry.assessment_type;
  if (!Object.hasOwn(assessmentTitles, entry.assessment_type)) throw new Error('Invalid assessment type');
  const profileId = await assessmentProfileId({ request: sharePointRequest, site: sharePointSite(), applicationId: identifier(entry.application_id), jobId: identifier(Math.abs(Number(entry.job_id))) });
  let found = [];
  let examId = entry.sharepoint_exam_id;
  if (examId) {
    examId = identifier(examId);
    const response = await sharePointRequest(exams + '/items(' + examId + ')?$select=Id,Title,ExamTitle');
    const item = response.d ?? response;
    if (identifier(item.Id) !== examId || ![title, String(profileId)].includes(item.Title)) throw new Error('Assessment requires reconciliation');
    found = [item];
  } else {
    const query = new URLSearchParams({ '$select': 'Id,Title,ExamTitle', '$filter': "Title eq '" + odata(title) + "'", '$top': '2' });
    found = collection(await sharePointRequest(exams + '/items?' + query), 'Invalid assessment search response');
    if (found.length > 1) throw new Error('Assessment requires reconciliation');
    examId = found[0]?.Id;
  }
  if (!examId) {
    const created = await sharePointWrite(exams + '/items', { __metadata: { type: 'SP.Data.ExamsListItem' }, Title: title, ExamTitle: assessmentTitles[entry.assessment_type], CandidateName: entry.name, ExamDate: new Date(entry.completed_at).toISOString() }, digest);
    examId = created.d?.Id ?? created.Id;
  }
  examId = identifier(examId);
  await db.prepare('UPDATE application_assessments SET sharepoint_exam_id=? WHERE application_id=? AND assessment_type=?').run(examId, entry.application_id, entry.assessment_type);
  if (found[0]?.ExamTitle && found[0].ExamTitle !== assessmentTitles[entry.assessment_type]) throw new Error('Assessment type requires reconciliation');
  await sharePointWrite(exams + '/items(' + examId + ')', { __metadata: { type: 'SP.Data.ExamsListItem' }, Title: String(profileId), ...(!found[0]?.ExamTitle ? { ExamTitle: assessmentTitles[entry.assessment_type] } : {}) }, digest, true);
  const fileName = 'ats-' + entry.assessment_type + '-application-' + identifier(entry.application_id) + '.pdf';
  const attachments = collection(await sharePointRequest(exams + '/items(' + examId + ')/AttachmentFiles?$select=FileName'), 'Invalid assessment attachments');
  const pdf = await assessmentPdf(entry);
  if (!attachments.some(file => file.FileName === fileName)) {
    try { await sharePointRequest(exams + '/items(' + examId + ")/AttachmentFiles/add(FileName='" + odata(fileName) + "')", { method: 'POST', body: pdf, headers: { 'Content-Type': 'application/pdf', 'X-RequestDigest': digest } }); }
    catch (error) { if (error.status !== 409) throw error; }
  }
  await uploadAssessmentDocument({ request: sharePointRequest, write: sharePointWrite, site: sharePointSite(), examId, profileId, candidateName: entry.name, assessmentType: entry.assessment_type, pdf, digest });
}

async function runAssessmentOutbox() {
  for (let count = 0; count < 10; count++) {
    const now = Date.now();
    const entry = await db.transaction(async tx => tx.prepare("UPDATE application_assessments SET locked_until=? WHERE (application_id,assessment_type)=(SELECT application_id,assessment_type FROM application_assessments WHERE sync_status='pending' AND next_attempt<=? AND locked_until<=? ORDER BY application_id,assessment_type LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *").get(now + 900000, now, now));
    if (!entry) break;
    try {
      const user = await db.prepare('SELECT users.name, applications.job_id FROM users JOIN applications ON applications.user_id=users.id WHERE applications.id=?').get(entry.application_id);
      await syncApplicationAssessment({ ...entry, name: user.name, job_id: user.job_id });
      await db.prepare("UPDATE application_assessments SET sync_status='sent',locked_until=0 WHERE application_id=? AND assessment_type=?").run(entry.application_id, entry.assessment_type);
    } catch (error) {
      const delay = Math.min(3600000, 60000 * 2 ** Math.min(entry.attempts, 6));
      await db.prepare('UPDATE application_assessments SET attempts=attempts+1,next_attempt=?,locked_until=0 WHERE application_id=? AND assessment_type=?').run(Date.now() + delay, entry.application_id, entry.assessment_type);
      console.error('SharePoint assessment synchronization failed; retry scheduled', { applicationId: entry.application_id, type: entry.assessment_type, ...(Number.isInteger(error.status) ? { httpStatus: error.status } : {}) });
    }
  }
}

export async function runSharePointOutbox() {
  if (running || process.env.SHAREPOINT_WRITES_ENABLED !== 'true') return;
  running = true;
  try {
    for (let count = 0; count < 10; count++) {
      const now = Date.now();
      const entry = await db.transaction(async (tx, connection) => { await connection.query('SELECT pg_advisory_xact_lock(18273646)'); return tx.prepare("UPDATE sharepoint_outbox SET locked_until=? WHERE application_id=(SELECT candidate.application_id FROM sharepoint_outbox candidate WHERE candidate.status='pending' AND candidate.next_attempt<=? AND candidate.locked_until<=? AND NOT EXISTS (SELECT 1 FROM sharepoint_outbox locked WHERE locked.user_id=candidate.user_id AND locked.locked_until>? AND locked.status='pending') ORDER BY candidate.application_id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *").get(now + 900000, now, now, now); });
      if (!entry) break;
      try {
        await syncApplication(entry);
        await db.prepare("UPDATE sharepoint_outbox SET status='sent', locked_until=0, last_error='' WHERE application_id=?").run(entry.application_id);
      } catch (error) {
        const delay = Math.min(3600000, 60000 * 2 ** Math.min(entry.attempts, 6));
        const reason = error.message === 'Multiple profiles match mobile' || error.message === 'Profile creation requires reconciliation' ? 'profile_conflict' : 'connection';
        await db.prepare('UPDATE sharepoint_outbox SET attempts=attempts+1, next_attempt=?, locked_until=0, last_error=? WHERE application_id=?').run(Date.now() + delay, reason, entry.application_id);
        const knownErrors = ['Invalid mobile number', 'Invalid resume data', 'Invalid SharePoint identifier', 'SharePoint is not configured', 'Invalid SharePoint site', 'Invalid SharePoint request', 'Invalid SharePoint digest', 'Invalid SharePoint response', 'Invalid profile search response', 'Multiple profiles match mobile', 'Profile creation requires reconciliation', 'Invalid resume search response', 'Resume requires reconciliation', 'Uploaded resume not found', 'Invalid assessment search response', 'Assessment requires reconciliation', 'Invalid assessment attachments', 'SharePoint transport unavailable', 'SharePoint transport failed', 'SharePoint request failed', 'SharePoint copy failed'];
        console.error('SharePoint synchronization failed; retry scheduled', { applicationId: entry.application_id, stage: error.syncStage || 'unknown', reason: knownErrors.includes(error.message) ? error.message : 'unexpected error', ...(Number.isInteger(error.status) ? { httpStatus: error.status } : {}), ...(Number.isInteger(error.curlCode) ? { curlCode: error.curlCode } : {}), ...(Array.isArray(error.profileIds) ? { profileIds: error.profileIds } : {}) });
      }
    }
    await runAssessmentOutbox();
  } finally { running = false; }
}

export function startSharePointOutbox() {
  if (process.env.SHAREPOINT_WRITES_ENABLED !== 'true') return;
  const run = () => void runSharePointOutbox().catch(() => console.error('SharePoint synchronization worker failed'));
  run();
  setInterval(run, 60000).unref();
}
