import { NextResponse } from 'next/server';
import { currentUser, db } from '../../../lib/db';
import { scoreHolland } from '../../../lib/holland';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'ابتدا وارد حساب خود شوید.' }, { status: 401 });
  return NextResponse.json({ completed: Boolean(await db.prepare('SELECT user_id FROM holland_assessments WHERE user_id=?').get(user.id)) });
}

export async function POST(request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'ابتدا وارد حساب خود شوید.' }, { status: 401 });
  try {
    const { answers } = await request.json();
    const result = scoreHolland(answers);
    await db.prepare("INSERT INTO holland_assessments(user_id,answers,result,completed_at) VALUES(?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET answers=excluded.answers,result=excluded.result,completed_at=excluded.completed_at").run(user.id, JSON.stringify(answers), JSON.stringify(result));
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'لطفاً به همه پرسش‌ها پاسخ دهید.' }, { status: 400 });
  }
}
