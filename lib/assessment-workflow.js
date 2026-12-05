import 'server-only';
import { db } from './db';
import { requiredAssessments } from './assessment-policy.mjs';
import { statusForApplication } from './sharepoint-application-status';

export async function assessmentWorkflow(applicationId, userId) {
  const application = await db.prepare("SELECT applications.*, COALESCE(sharepoint_outbox.status, 'legacy') AS sync_status, sharepoint_jobs.data AS job_data FROM applications LEFT JOIN sharepoint_outbox ON sharepoint_outbox.application_id=applications.id LEFT JOIN sharepoint_jobs ON sharepoint_jobs.id=applications.job_id WHERE applications.id=? AND applications.user_id=?").get(applicationId, userId);
  if (!application) return { error: 'درخواست یافت نشد.', statusCode: 404 };
  if (application.sync_status !== 'sent') return { error: 'درخواست هنوز به شیرپوینت ارسال نشده است.', statusCode: 409 };
  const current = await statusForApplication(application);
  if (current.status_unavailable) return { error: 'دریافت وضعیت درخواست از شیرپوینت امکان‌پذیر نیست.', statusCode: 503 };
  if (!['در انتظار آزمون', 'مصاحبه'].includes(current.status)) return { error: 'آزمون برای این درخواست فعال نیست.', statusCode: 409 };
  let job = {};
  try { job = JSON.parse(application.job_data || '{}'); } catch { job = {}; }
  const required = requiredAssessments(application.job_level || job.level);
  if (!required) return { error: 'سطح شغلی این درخواست مشخص نیست. با منابع انسانی تماس بگیرید.', statusCode: 409 };
  const completed = await db.prepare('SELECT assessment_type,sync_status,completed_at FROM application_assessments WHERE application_id=?').all(application.id);
  return { application: { id: application.id, job_title: application.job_title }, required, completed };
}
