"use client";
import { useEffect, useState } from 'react';
import Career, { api, useCareer } from '../../career';
import AssessmentResults from '../results';

const titles = { scl90: 'آزمون SCL-90', hartman: 'آزمون هارتمن', holland: 'آزمون هالند', leadership: 'آزمون سبک رهبری' };

function Results() {
  const { user, loaded, setAuth, go } = useCareer();
  const [applicationId, setApplicationId] = useState('');
  const [selected, setSelected] = useState('');
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('applicationId') || '';
    setApplicationId(id);
    if (!id) setError('نتایج را از صفحه درخواست‌های من انتخاب کنید.');
    setSelected(params.get('type') || '');
  }, []);
  useEffect(() => {
    if (!user || !applicationId) return;
    let active = true;
    api('assessment-results?applicationId=' + encodeURIComponent(applicationId)).then(data => {
      if (active) setResults(data.results);
    }).catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [user, applicationId]);
  if (!loaded) return <main className="mx-auto min-h-96 max-w-4xl p-10">در حال بارگذاری...</main>;
  if (!user) return <main className="mx-auto min-h-96 max-w-4xl p-10"><p>برای مشاهده نتایج وارد حساب خود شوید.</p><button className="mt-4 rounded-xl bg-[#07539b] px-5 py-3 text-white" onClick={() => setAuth('login')}>ورود به حساب</button></main>;
  const current = results?.find(item => item.type === selected);
  return <main className="min-h-screen bg-slate-50 px-4 py-10" dir="rtl"><div className="mx-auto max-w-4xl">
    <div className="rounded-3xl bg-[#07539b] p-7 text-white"><h1 className="text-2xl font-bold">نتایج آزمون‌ها</h1><p className="mt-3 text-blue-100">نتایج ثبت‌شده شما برای این درخواست</p></div>
    {error ? <p className="mt-6 rounded-xl bg-white p-5">{error}</p> : !results ? <p className="mt-6">در حال دریافت نتایج...</p> : results.length === 0 ? <p className="mt-6 rounded-xl bg-white p-5">هنوز نتیجه‌ای برای این درخواست ثبت نشده است.</p> : <>
      <div className="mt-6 flex flex-wrap gap-3">{results.map(item => <button key={item.type} onClick={() => setSelected(item.type)} className={'rounded-xl border px-4 py-3 text-sm font-bold ' + (selected === item.type ? 'border-blue-700 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-700')}>{titles[item.type] || item.type}</button>)}</div>
      {current ? <><h2 className="mt-6 font-bold">{titles[current.type]}</h2><AssessmentResults key={current.type} type={current.type} result={current.result} onBack={() => setSelected('')} /></> : <p className="mt-6 text-sm text-slate-600">برای مشاهده جزئیات، یک آزمون را انتخاب کنید.</p>}
    </>}
    <div className="mt-6 flex flex-wrap gap-4"><button className="text-sm text-blue-700" onClick={() => go('/applications')}>بازگشت به درخواست‌ها</button>{applicationId && <button className="text-sm text-blue-700" onClick={() => go('/assessment?applicationId=' + encodeURIComponent(applicationId))}>آزمون‌های این درخواست</button>}</div>
  </div></main>;
}
export default function Page() { return <Career><Results /></Career>; }
