export async function uploadAssessmentDocument({ request, site, examId, assessmentType, pdf, digest }) {
  if (!Number.isSafeInteger(examId) || examId < 1 || !['hartman', 'scl90', 'holland', 'leadership'].includes(assessmentType)) throw new Error('Invalid assessment document identifier');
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
  if (await find()) return;
  try {
    await request(folderEndpoint + `/Files/add(url='${fileName}',overwrite=false)`, { method: 'POST', body: pdf, headers: { 'Content-Type': 'application/pdf', 'X-RequestDigest': digest } });
  } catch (error) {
    if (error.status !== 409 || !await find()) throw error;
  }
  if (!await find()) throw new Error('Uploaded assessment document not found');
}
