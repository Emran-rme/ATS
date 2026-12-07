"use client";

import { useState } from 'react';
import { assessmentChartEntries, chartColors } from '../../lib/assessment-chart-data.mjs';

const colors = chartColors;
const number = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 });

function RoundChart({ entries, variant, type }) {
  const total = entries.reduce((sum, item) => sum + Math.max(0, item.value), 0);
  let position = 0;
  const stops = entries.map((item, index) => {
    const start = position;
    position += total ? Math.max(0, item.value) / total * 100 : 0;
    return `${colors[index % colors.length]} ${start}% ${position}%`;
  });
  return <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-center sm:gap-12">
    <div role="img" aria-label={type === 'hartman' ? 'نمودار توزیع انتخاب‌ها؛ مقادیر در راهنمای نمودار آمده است' : 'نمودار سهم نسبی امتیازها؛ مقادیر در راهنمای نمودار آمده است'} className="relative grid h-48 w-48 shrink-0 place-items-center rounded-full shadow-sm sm:h-56 sm:w-56" style={{ background: total ? `conic-gradient(${stops.join(',')})` : '#e2e8f0' }}>
      {variant === 'donut' && <div className="grid h-[70%] w-[70%] place-items-center rounded-full bg-white text-center"><div><p className="text-xs text-slate-500">{type === 'hartman' ? 'مجموع سهم‌ها' : 'مجموع امتیازها'}</p><p className="mt-2 text-2xl font-extrabold text-[#18344c]">{number.format(total)}{type === 'hartman' ? '٪' : ''}</p></div></div>}
    </div>
    <ul className="grid w-full max-w-sm gap-3">{entries.map((item, index) => <li key={item.label} className="flex items-center justify-between gap-4 text-sm"><span className="flex items-center gap-2 text-slate-700"><span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} />{item.label}{item.detail && <span className="text-xs text-slate-400" dir="ltr">{item.detail}</span>}</span><span className="font-bold text-slate-700" dir="ltr">{number.format(item.value)}{type === 'hartman' ? '٪' : ''}</span></li>)}</ul>
  </div>;
}

function BarChart({ entries, type }) {
  return <div className="space-y-5">{entries.map((item, index) => <div key={item.label}>
    <div className="mb-2 flex items-center justify-between gap-4 text-sm"><span className="font-medium text-slate-700">{item.label} {item.detail && <span dir="ltr" className="text-xs text-slate-400">({item.detail})</span>}</span><span dir="ltr" className="shrink-0 font-bold text-slate-700">{number.format(item.value)}{type === 'hartman' ? '٪' : ' / ' + number.format(item.maximum)}</span></div>
    <div className="h-3 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={item.label} aria-valuemin={0} aria-valuemax={item.maximum} aria-valuenow={item.value}><div className="h-full rounded-full" style={{ backgroundColor: colors[index % colors.length], width: `${Math.max(0, Math.min(100, item.value / item.maximum * 100))}%` }} /></div>
    {Number.isFinite(item.count) && <p className="mt-1 text-xs text-slate-400">{number.format(item.count)} پاسخ</p>}
  </div>)}</div>;
}

export default function AssessmentResults({ type, result, onBack }) {
  const [chart, setChart] = useState('bar');
  const entries = assessmentChartEntries(type, result);
  const chartOptions = [{ id: 'bar', label: 'میله‌ای' }, { id: 'donut', label: 'دونات' }, { id: 'pie', label: 'دایره‌ای' }];
  return <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8" dir="rtl">
    <button type="button" onClick={onBack} className="text-sm font-bold text-[#07539b]">← بازگشت به فهرست نتایج</button>
    <div className="mt-6 flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold text-teal-600">گزارش نتیجه</p><h2 className="mt-2 text-xl font-extrabold text-[#18344c]">نمایی از پاسخ‌های شما</h2><p className="mt-2 text-sm leading-7 text-slate-500">امتیازهای ثبت‌شده در هر بخش را در نمودار مشاهده کنید.</p></div>{type === 'holland' && result.code && <div className="rounded-2xl bg-blue-50 px-5 py-3 text-center"><p className="text-xs text-blue-700">کد علایق</p><p dir="ltr" className="mt-1 text-xl font-extrabold tracking-widest text-[#07539b]">{result.code}</p></div>}</div>
    {type === 'scl90' && <p className="mt-6 rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm leading-7 text-slate-700">این نتیجه یک پرسشنامه غربالگری است، تشخیص پزشکی یا معیار پذیرش و رد شغلی نیست و برای تفسیر به متخصص نیاز دارد.</p>}
    {type === 'scl90' && <div className="mt-6 grid gap-3 sm:grid-cols-3">{[['gsi', 'میانگین کلی نشانه‌ها'], ['pst', 'تعداد پاسخ‌های غیرصفر'], ['psdi', 'میانگین پاسخ‌های غیرصفر']].map(([key, label]) => <div key={key} className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{label} <span dir="ltr">({key.toUpperCase()})</span></p><p className="mt-2 text-xl font-extrabold text-[#18344c]">{Number.isFinite(result[key]) ? number.format(result[key]) : '—'}</p></div>)}</div>}
    <div className="mt-7 rounded-2xl border border-slate-100 bg-slate-50/60 p-5 sm:p-6"><div className="mb-7 flex flex-wrap items-center justify-between gap-4"><div><h3 className="font-bold text-slate-800">جزئیات امتیازها</h3><p className="mt-2 text-xs leading-6 text-slate-500">{type === 'hartman' ? 'درصد انتخاب هر گزینه از کل پاسخ‌ها' : type === 'holland' ? 'امتیاز هر گروه از حداکثر ۴۰' : type === 'scl90' ? 'میانگین هر بُعد در مقیاس صفر تا ۴' : 'امتیاز هر بُعد نسبت به تعداد پرسش‌های همان بُعد'}</p></div>{chartOptions.length > 1 && <div className="flex rounded-xl bg-white p-1 shadow-sm" role="group" aria-label="نوع نمودار">{chartOptions.map(option => <button key={option.id} type="button" aria-pressed={chart === option.id} onClick={() => setChart(option.id)} className={'rounded-lg px-3 py-2 text-xs font-bold transition ' + (chart === option.id ? 'bg-[#07539b] text-white' : 'text-slate-500 hover:bg-slate-50')}>{option.label}</button>)}</div>}</div>
      {entries.length === 0 ? <p className="text-sm text-slate-500">جزئیات امتیازی برای نمایش در دسترس نیست.</p> : chart === 'bar' ? <BarChart entries={entries} type={type} /> : <RoundChart entries={entries} variant={chart} type={type} />}
      {type !== 'hartman' && chart !== 'bar' && <p className="mt-6 text-xs leading-6 text-slate-500">بخش‌ها نسبت عدد هر بُعد به مجموع اعداد نمایش‌داده‌شده را نشان می‌دهند؛ این نسبت‌ها احتمال، شدت یا تشخیص نیستند. برای مقایسه با مقیاس هر بُعد از نمودار میله‌ای استفاده کنید.</p>}
    </div>
  </section>;
}
