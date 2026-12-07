import { NextResponse } from 'next/server';
import { currentUser, db } from '../../../lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'ابتدا وارد حساب خود شوید.' }, { status: 401 });
  const applicationId = Number(new URL(request.url).searchParams.get('applicationId'));
  if (!Number.isSafeInteger(applicationId) || applicationId < 1) return NextResponse.json({ error: 'شناسه درخواست معتبر نیست.' }, { status: 400 });
  const application = await db.prepare('SELECT id FROM applications WHERE id=? AND user_id=?').get(applicationId, user.id);
  if (!application) return NextResponse.json({ error: 'درخواست یافت نشد.' }, { status: 404 });
  const rows = await db.prepare('SELECT assessment_type,result,completed_at,sync_status FROM application_assessments WHERE application_id=?').all(applicationId);
  return NextResponse.json({ results: rows.map(row => ({ type: row.assessment_type, result: JSON.parse(row.result), completedAt: row.completed_at, syncStatus: row.sync_status })) }, { headers: { 'Cache-Control': 'no-store, private' } });
}
