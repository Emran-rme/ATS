import { NextResponse } from 'next/server';
import { currentUser, db } from '../../../lib/db';
import { assessmentWorkflow } from '../../../lib/assessment-workflow';
import { scoreAssessment } from '../../../lib/assessment-scoring.mjs';
import { scoreHolland } from '../../../lib/holland';
import { runSharePointOutbox } from '../../../lib/sharepoint-outbox';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function context(request) {
  const user = await currentUser();
  if (!user) return { error: 'ابتدا وارد حساب خود شوید.', statusCode: 401 };
  const applicationId = Number(new URL(request.url).searchParams.get('applicationId'));
  if (!Number.isSafeInteger(applicationId) || applicationId < 1) return { error: 'شناسه درخواست معتبر نیست.', statusCode: 400 };
  return assessmentWorkflow(applicationId, user.id);
}

export async function GET(request) {
  const workflow = await context(request);
  if (workflow.error) return NextResponse.json({ error: workflow.error }, { status: workflow.statusCode });
  return NextResponse.json(workflow);
}

export async function POST(request) {
  const workflow = await context(request);
  if (workflow.error) return NextResponse.json({ error: workflow.error }, { status: workflow.statusCode });
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'اطلاعات ارسالی معتبر نیست.' }, { status: 400 }); }
  if (!workflow.required.includes(body.type)) return NextResponse.json({ error: 'این آزمون برای درخواست شما فعال نیست.' }, { status: 400 });
  let result;
  try { result = body.type === 'holland' ? scoreHolland(body.answers) : scoreAssessment(body.type, body.answers); }
  catch { return NextResponse.json({ error: 'لطفاً به همه پرسش‌ها پاسخ دهید.' }, { status: 400 }); }
  const inserted = await db.prepare('INSERT INTO application_assessments(application_id,assessment_type,answers,result) VALUES(?,?,?,?) ON CONFLICT DO NOTHING').run(workflow.application.id, body.type, JSON.stringify(body.answers), JSON.stringify(result));
  if (!inserted.changes) return NextResponse.json({ error: 'این آزمون قبلاً ثبت شده است.' }, { status: 409 });
  void runSharePointOutbox().catch(() => console.error('SharePoint synchronization worker failed'));
  return NextResponse.json({ ok: true });
}
