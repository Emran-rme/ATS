import test from 'node:test';
import assert from 'node:assert/strict';
import { uploadAssessmentDocument } from '../lib/assessment-document.mjs';

const options = { site: 'http://gpasharepoint/sites/hrm', examId: 42, assessmentType: 'hartman', pdf: Buffer.from('pdf'), digest: 'digest' };

test('uploads one PDF and reuses it on retry', async () => {
  let file;
  let uploads = 0;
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
  await uploadAssessmentDocument({ ...options, request });
  await uploadAssessmentDocument({ ...options, request });
  assert.equal(uploads, 1);
});

test('does not accept a mismatched existing document', async () => {
  const request = async () => ({ d: { results: [{ Name: 'ats-exam-42-hartman.pdf', ServerRelativeUrl: '/elsewhere/file.pdf' }] } });
  await assert.rejects(uploadAssessmentDocument({ ...options, request }), /reconciliation/);
});

test('does not mark a missing uploaded document as successful', async () => {
  const request = async () => ({ d: { results: [] } });
  await assert.rejects(uploadAssessmentDocument({ ...options, request }), /not found/);
});
