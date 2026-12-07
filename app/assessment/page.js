"use client";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import Career, { api, useCareer } from "../career";
import questionBank from "../../lib/assessment-questions.json";
import { hollandQuestions, hollandOptions } from "../../lib/holland";

const titles = { scl90: "آزمون SCL-90", hartman: "آزمون هارتمن", holland: "آزمون هالند", leadership: "آزمون سبک رهبری" };

function Assessment() {
  const { user, loaded, setAuth, go } = useCareer();
  const [workflow, setWorkflow] = useState(null), [error, setError] = useState(''), [type, setType] = useState('');
  const [answers, setAnswers] = useState([]), [page, setPage] = useState(0), [busy, setBusy] = useState(false);
  const applicationId = typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('applicationId');
  async function load() {
    try { setWorkflow(await api('assessments?applicationId=' + encodeURIComponent(applicationId))); setError(''); }
    catch (failure) { setError(failure.message); }
  }
  useEffect(() => { if (user && applicationId) load(); }, [user, applicationId]);
  if (!loaded) return <main className="mx-auto min-h-96 max-w-4xl p-10">در حال بارگذاری...</main>;
  if (!user) return <main className="mx-auto min-h-96 max-w-4xl p-10"><p>برای تکمیل آزمون وارد حساب خود شوید.</p><button className="mt-4 rounded-xl bg-[#07539b] px-5 py-3 text-white" onClick={() => setAuth('login')}>ورود به حساب</button></main>;
  if (!applicationId || error) return <main className="mx-auto min-h-96 max-w-4xl p-10"><p>{error || 'آزمون را از صفحه درخواست‌های من انتخاب کنید.'}</p><button className="mt-4 text-blue-700" onClick={() => go('/applications')}>بازگشت به درخواست‌ها</button></main>;
  if (!workflow) return <main className="mx-auto min-h-96 max-w-4xl p-10">در حال دریافت آزمون‌ها...</main>;
  const questions = type === 'holland' ? hollandQuestions.map(question => ({ ...question, options: hollandOptions })) : questionBank[type] || [];
  const pageSize = 8, pageCount = Math.ceil(questions.length / pageSize), count = answers.filter(Boolean).length;
  const current = questions.slice(page * pageSize, (page + 1) * pageSize);
  const pageComplete = current.every((question, index) => answers[page * pageSize + index]);
  function start(selected) { setType(selected); setAnswers(Array((selected === 'holland' ? hollandQuestions : questionBank[selected]).length).fill(null)); setPage(0); }
  async function submit() {
    setBusy(true);
    try { await api('assessments?applicationId=' + encodeURIComponent(applicationId), { type, answers }); toast.success('آزمون ثبت شد و در صف ارسال قرار گرفت.'); go('/assessment/results?applicationId=' + encodeURIComponent(applicationId) + '&type=' + encodeURIComponent(type)); }
    catch (failure) { toast.error(failure.message); }
    finally { setBusy(false); }
  }
  return <main className="min-h-screen bg-slate-50 px-4 py-10"><div className="mx-auto max-w-4xl">
    <div className="rounded-3xl bg-[#07539b] p-7 text-white"><p className="text-sm text-blue-100">درخواست {workflow.application.job_title}</p><h1 className="mt-3 text-2xl font-bold">{type ? titles[type] : 'آزمون‌های استخدامی'}</h1><p className="mt-3 leading-7 text-blue-100">{type ? 'لطفاً به همه پرسش‌ها پاسخ دهید و نتیجه را ثبت کنید.' : 'آزمون‌های مورد نیاز این موقعیت را تکمیل کنید.'}</p>{type && <p className="mt-4 text-sm">{count} از {questions.length} پاسخ داده شده</p>}</div>
    {!type ? <div className="mt-6 grid gap-4 sm:grid-cols-2">{workflow.required.map(item => { const completed = workflow.completed.find(record => record.assessment_type === item); return <div key={item} className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-bold">{titles[item]}</h2><p className="mt-3 text-sm text-slate-500">{completed ? completed.sync_status === 'sent' ? 'ثبت و ارسال شد' : 'ثبت شده؛ در انتظار ارسال نهایی' : 'تکمیل نشده'}</p>{!completed && <button className="mt-5 rounded-xl bg-[#07539b] px-5 py-3 text-sm text-white" onClick={() => start(item)}>شروع آزمون</button>}</div>; })}<button className="text-right text-sm text-blue-700" onClick={() => go('/applications')}>بازگشت به درخواست‌ها</button></div> : <>
      <button className="mt-5 text-sm text-blue-700" onClick={() => setType('')}>بازگشت به آزمون‌ها</button>
      <div className="mt-4 space-y-4">{current.map((question, index) => { const position = page * pageSize + index; return <fieldset key={position} className="rounded-2xl border border-slate-200 bg-white p-5"><legend className="sr-only">پرسش {position + 1}</legend><p className="mb-4 font-bold leading-7">{position + 1}. {question.text}</p><div className="grid gap-2 sm:grid-cols-2">{question.options.map((option, optionIndex) => <label key={optionIndex} className={'cursor-pointer rounded-xl border p-3 text-sm ' + (answers[position] === optionIndex + 1 ? 'border-blue-600 bg-blue-50' : 'border-slate-200')}><input className="ml-2" type="radio" name={'question-' + position} checked={answers[position] === optionIndex + 1} onChange={() => setAnswers(previous => previous.map((value, answerIndex) => answerIndex === position ? optionIndex + 1 : value))} />{option}</label>)}</div></fieldset>; })}</div>
      <div className="mt-6 flex items-center justify-between gap-3"><button className="rounded-xl border bg-white px-5 py-3 disabled:opacity-40" disabled={!page || busy} onClick={() => setPage(page - 1)}>مرحله قبل</button><span className="text-sm">{page + 1} از {pageCount}</span>{page < pageCount - 1 ? <button disabled={!pageComplete} className="rounded-xl bg-[#07539b] px-5 py-3 text-white disabled:opacity-40" onClick={() => { setPage(page + 1); window.scrollTo(0, 0); }}>مرحله بعد</button> : <button disabled={count !== questions.length || busy} className="rounded-xl bg-[#07539b] px-5 py-3 text-white disabled:opacity-40" onClick={submit}>{busy ? 'در حال ثبت...' : 'ثبت آزمون'}</button>}</div>
    </>}
  </div></main>;
}
export default function Page() { return <Career><Assessment /></Career>; }
