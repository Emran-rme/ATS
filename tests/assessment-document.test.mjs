import test from 'node:test';
import assert from 'node:assert/strict';
import { assessmentProfileId, assessmentTitles, uploadAssessmentDocument } from '../lib/assessment-document.mjs';

const options = { site: 'http://gpasharepoint/sites/hrm', examId: 42, profileId: 81, candidateName: 'کارجو', assessmentType: 'hartman', pdf: Buffer.from('pdf'), digest: 'digest' };

test('uploads one PDF and reuses it on retry', async () => {
  let file;
  let uploads = 0;
  const writes = [];
  const write = async (...args) => writes.push(args);
  const request = async (url, params) => {
    if (params?.method === 'POST') {
      uploads++;
      assert.match(url, /overwrite=false/);
      assert.deepEqual(params.body, options.pdf);
      file = { Name: 'ats-exam-42-hartman.pdf', ServerRelativeUrl: '/sites/hrm/ExamDocuments/ats-exam-42-hartman.pdf' };
      return {};
    }
    return { d: { results: file ? [file] : [] } };
  };
  await uploadAssessmentDocument({ ...options, request, write });
  await uploadAssessmentDocument({ ...options, request, write });
  assert.equal(uploads, 1);
  assert.equal(writes.length, 2);
  assert.deepEqual(writes[0][1], { __metadata: { type: 'SP.Data.ExamDocumentsItem' }, Title: 'کارجو', ExamCode: '81', Exam: assessmentTitles.hartman, ExamID: '42' });
  assert.equal(writes[0][3], true);
});

test('finds the profile from the resume belonging to the application', async () => {
  const request = async () => ({ d: { results: [{ FileRef: '/sites/hrm/ResumesLib/ats-job-15-application-1.pdf', RID: '15', ProfileID: '81' }] } });
  assert.equal(await assessmentProfileId({ request, site: options.site, applicationId: 1, jobId: 15 }), 81);
});

test('does not assign an absent profile or an unrelated resume', async () => {
  const missing = async () => ({ d: { results: [{ FileRef: '/sites/hrm/ResumesLib/ats-job-15-application-1.pdf', RID: '15', ProfileID: null }] } });
  const unrelated = async () => ({ d: { results: [{ FileRef: '/sites/hrm/ResumesLib/other.pdf', RID: '15', ProfileID: '81' }] } });
  await assert.rejects(assessmentProfileId({ request: missing, site: options.site, applicationId: 1, jobId: 15 }), /not available/);
  await assert.rejects(assessmentProfileId({ request: unrelated, site: options.site, applicationId: 1, jobId: 15 }), /reconciliation/);
});

test('does not accept a mismatched existing document', async () => {
  const request = async () => ({ d: { results: [{ Name: 'ats-exam-42-hartman.pdf', ServerRelativeUrl: '/elsewhere/file.pdf' }] } });
  await assert.rejects(uploadAssessmentDocument({ ...options, request }), /reconciliation/);
});

test('does not mark a missing uploaded document as successful', async () => {
  const request = async () => ({ d: { results: [] } });
  await assert.rejects(uploadAssessmentDocument({ ...options, request }), /not found/);
});
