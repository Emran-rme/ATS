"use client";
import { useState } from "react";
import { toast } from "react-toastify";
import Career, { api, useCareer } from "../career";
import { hollandQuestions, hollandOptions } from "../../lib/holland";

function Assessment() {
    const { user, loaded, setAuth, go } = useCareer();
    const [answers, setAnswers] = useState(Array(hollandQuestions.length).fill(null));
    const [page, setPage] = useState(0), [busy, setBusy] = useState(false);
    const pageSize = 8, count = answers.filter(answer => answer !== null).length;
    const questions = hollandQuestions.slice(page * pageSize, (page + 1) * pageSize);
    const complete = questions.every(question => answers[question.id - 1] !== null);
    async function submit() {
        if (count !== hollandQuestions.length) return;
        setBusy(true);
        try {
            await api('holland', { answers });
            const jobId = new URLSearchParams(window.location.search).get('jobId');
            if (jobId) {
                await api('apply', { jobId: Number(jobId) });
                toast.success('آزمون تکمیل و درخواست شما ثبت شد.');
                go('/applications');
            } else {
                toast.success('آزمون شما ثبت شد.');
                go('/jobs');
            }
        } catch (error) { toast.error(error.message); }
        finally { setBusy(false); }
    }
    if (!loaded) return <main className="mx-auto min-h-96 max-w-4xl p-10">در حال بارگذاری...</main>;
    if (!user) return <main className="mx-auto min-h-96 max-w-4xl p-10"><p>برای تکمیل آزمون وارد حساب خود شوید.</p><button className="mt-4 rounded-xl bg-[#07539b] px-5 py-3 text-white" onClick={() => setAuth('login')}>ورود به حساب</button></main>;
    return <main className="min-h-screen bg-slate-50 px-4 py-10"><div className="mx-auto max-w-4xl">
        <div className="rounded-3xl bg-[#07539b] p-7 text-white md:p-10"><p className="text-sm text-blue-100">مرحله پیش از ارسال رزومه</p><h1 className="mt-3 text-2xl font-bold">آزمون علایق شغلی هالند</h1><p className="mt-3 leading-7 text-blue-100">میزان علاقه خود را به هر فعالیت انتخاب کنید. پاسخ‌های شما همراه درخواست در اختیار تیم استخدام قرار می‌گیرد.</p><div className="mt-6 flex justify-between text-sm"><span>پیشرفت آزمون</span><span>{count} از {hollandQuestions.length}</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-yellow-400" style={{width: `${100 * count / hollandQuestions.length}%`}} /></div></div>
        <div className="mt-6 space-y-4">{questions.map(question => <fieldset key={question.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><legend className="sr-only">پرسش {question.id}</legend><p className="mb-5 font-bold leading-7 text-slate-800"><span className="ml-2 text-[#07539b]">{question.id}.</span>{question.text}</p><div className="grid gap-2 sm:grid-cols-5">{hollandOptions.map((option, index) => <label key={option} className={'cursor-pointer rounded-xl border px-3 py-3 text-center text-xs leading-6 transition ' + (answers[question.id - 1] === index + 1 ? 'border-[#07539b] bg-blue-50 font-bold text-[#07539b]' : 'border-slate-200 text-slate-600 hover:bg-slate-50')}><input className="sr-only" type="radio" name={'question-' + question.id} checked={answers[question.id - 1] === index + 1} onChange={() => setAnswers(previous => previous.map((value, answerIndex) => answerIndex === question.id - 1 ? index + 1 : value))} />{option}</label>)}</div></fieldset>)}</div>
        <div className="mt-6 flex items-center justify-between gap-3"><button className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-slate-600 disabled:opacity-40" disabled={!page || busy} onClick={() => { setPage(page - 1); window.scrollTo(0, 0); }}>مرحله قبل</button><span className="text-sm text-slate-500">مرحله {page + 1} از ۶</span>{page < 5 ? <button disabled={!complete} className="rounded-xl bg-[#07539b] px-5 py-3 text-white disabled:opacity-40" onClick={() => { setPage(page + 1); window.scrollTo(0, 0); }}>مرحله بعد</button> : <button disabled={!complete || busy} className="rounded-xl bg-[#07539b] px-5 py-3 text-white disabled:opacity-40" onClick={submit}>{busy ? 'در حال ثبت...' : 'ثبت آزمون و ارسال رزومه'}</button>}</div>
    </div></main>;
}
export default function Page() { return <Career><Assessment /></Career>; }
