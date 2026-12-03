import 'server-only';
import { sharePointRequest } from './sharepoint-write';

const resumes = "_api/web/lists(guid'148f756c-9a3d-4f90-8b07-f4192c6dfdca')";

async function statusForApplication(application) {
  const jobId = Math.abs(Number(application.job_id));
  const applicationId = Number(application.id);
  if (!Number.isSafeInteger(jobId) || jobId < 1 || !Number.isSafeInteger(applicationId) || applicationId < 1) return application;
  const fileName = `ats-job-${jobId}-application-${applicationId}.pdf`;
  const query = new URLSearchParams({ '$select': 'FileLeafRef,RID,Status', '$filter': `FileLeafRef eq '${fileName}'`, '$top': '2' });
  try {
    const response = await sharePointRequest(`${resumes}/items?${query}`);
    const items = response?.d?.results ?? response?.value;
    if (!Array.isArray(items) || items.length !== 1 || String(items[0].RID) !== String(jobId)) return { ...application, status_unavailable: true };
    const status = String(items[0].Status || '').trim();
    if (status === 'رد شده') return { ...application, status: 'رد شده' };
    if (status === 'در حال بررسی') return { ...application, status: 'در انتظار آزمون' };
    return application;
  } catch {
    return { ...application, status_unavailable: true };
  }
}

export async function applicationStatuses(applications) {
  const result = [];
  for (let offset = 0; offset < applications.length; offset += 5) {
    result.push(...await Promise.all(applications.slice(offset, offset + 5).map(application => application.sync_status === 'sent' ? statusForApplication(application) : application)));
  }
  return result;
}
