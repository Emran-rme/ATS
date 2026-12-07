export const assessmentTitles = { hartman: 'آزمون شخصیت هارتمن (Color Code؛ ابزار تکمیلی)', scl90: 'پرسش‌نامه نشانه‌های روان‌شناختی (SCL‑90‑R؛ ابزار غربالگری بالینی، نه معیار پذیرش یا رد کارجو)', holland: 'رغبت‌سنج شغلی هالند (RIASEC)', leadership: 'پرسش‌نامه سبک رهبری (برای نقش‌های مدیریتی)' };

export async function assessmentProfileId({ request, site, applicationId, jobId }) {
  if (!Number.isSafeInteger(applicationId) || applicationId < 1 || !Number.isSafeInteger(jobId) || jobId < 1) throw new Error('Invalid application identifier');
  const fileName = `ats-job-${jobId}-application-${applicationId}.pdf`;
  const query = new URLSearchParams({ '$select': 'FileLeafRef,FileRef,RID,ProfileID', '$filter': `FileLeafRef eq '${fileName}'`, '$top': '2' });
  const response = await request("_api/web/lists(guid'148f756c-9a3d-4f90-8b07-f4192c6dfdca')/items?" + query);
  const items = response?.d?.results ?? response?.value;
  const expectedPath = new URL(site).pathname.replace(/\/$/, '') + '/ResumesLib/' + fileName;
  if (!Array.isArray(items) || items.length !== 1 || items[0].FileRef !== expectedPath || String(items[0].RID) !== String(jobId)) throw new Error('Assessment profile requires reconciliation');
  const profileId = Number(items[0].ProfileID);
  if (!Number.isSafeInteger(profileId) || profileId < 1) throw new Error('Assessment profile not available');
  return profileId;
}

export async function uploadAssessmentDocument({ request, write, site, examId, profileId, candidateName, assessmentType, pdf, digest }) {
  if (!Number.isSafeInteger(examId) || examId < 1 || !Number.isSafeInteger(profileId) || profileId < 1 || !assessmentTitles[assessmentType] || !candidateName?.trim()) throw new Error('Invalid assessment document identifier');
  const folder = new URL(site).pathname.replace(/\/$/, '') + '/ExamDocuments';
  const fileName = `ats-exam-${examId}-${assessmentType}.pdf`;
  const folderEndpoint = `_api/web/GetFolderByServerRelativeUrl('${folder.replace(/'/g, "''")}')`;
  const query = new URLSearchParams({ '$select': 'Name,ServerRelativeUrl', '$filter': `Name eq '${fileName}'`, '$top': '2' });
  const find = async () => {
    const response = await request(folderEndpoint + '/Files?' + query);
    const files = response?.d?.results ?? response?.value;
    if (!Array.isArray(files)) throw new Error('Invalid assessment document search');
    if (files.length > 1 || (files.length && (files[0].Name !== fileName || files[0].ServerRelativeUrl !== folder + '/' + fileName))) throw new Error('Assessment document requires reconciliation');
    return files.length > 0;
  };
  if (!await find()) {
    try {
      await request(folderEndpoint + `/Files/add(url='${fileName}',overwrite=false)`, { method: 'POST', body: pdf, headers: { 'Content-Type': 'application/pdf', 'X-RequestDigest': digest } });
    } catch (error) {
      if (error.status !== 409 || !await find()) throw error;
    }
    if (!await find()) throw new Error('Uploaded assessment document not found');
  }
  const filePath = (folder + '/' + fileName).replace(/'/g, "''");
  const itemEndpoint = `_api/web/GetFileByServerRelativeUrl('${filePath}')/ListItemAllFields`;
  await write(itemEndpoint, { __metadata: { type: 'SP.Data.ExamDocumentsItem' }, Title: candidateName, ExamCode: String(profileId), Exam: assessmentTitles[assessmentType], ExamID: String(examId) }, digest, true);
}
