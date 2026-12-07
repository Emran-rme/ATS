"use client";

const hollandLabels = { R: 'عمل‌گرا', I: 'جست‌وجوگر', A: 'هنری', S: 'اجتماعی', E: 'کارآفرین', C: 'قراردادی' };
const sclLabels = { SOM: 'جسمانی‌سازی', OC: 'وسواس فکری و عملی', INT: 'حساسیت بین‌فردی', DEP: 'افسردگی', ANX: 'اضطراب', HOS: 'پرخاشگری', PHOB: 'ترس مرضی', PAR: 'افکار پارانوئیدی', PSY: 'روان‌پریشی', AD: 'پرسش‌های تکمیلی' };

export default function AssessmentResults({ type, result, onBack }) {
  let entries = [];
  let maximum = 1;
  if (type === 'hartman') { entries = (result.percentages || []).map((value, index) => ['گزینه ' + (index + 1), value]); maximum = 100; }
  if (type === 'holland') { entries = Object.entries(result.scores || {}).map(([key, value]) => [hollandLabels[key] || key, value]); maximum = 40; }
  if (type === 'scl90') { entries = Object.entries(result.dimensions || {}).map(([key, value]) => [sclLabels[key] || key, value]); maximum = 4; }
  if (type === 'leadership') { entries = Object.entries(result.scores || {}); maximum = Math.max(1, ...entries.map(([, value]) => value)); }
  const formatter = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 });
  return <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" dir="rtl">
    <button type="button" onClick={onBack} className="text-sm font-bold text-[#07539b]">بازگشت به آزمون‌ها</button>
    <h2 className="mt-5 text-lg font-bold text-slate-800">نتیجه ثبت‌شده آزمون</h2>
    {type === 'holland' && <p className="mt-3 text-sm text-slate-600">کد علایق: <span dir="ltr" className="font-bold">{result.code}</span></p>}
    {type === 'leadership' && <p className="mt-3 text-xs leading-6 text-slate-500">طول میله‌ها نسبت به بالاترین امتیاز این آزمون نمایش داده می‌شود.</p>}
    <div className="mt-6 space-y-4">{entries.map(([label, value]) => <div key={label}>
      <div className="mb-2 flex justify-between gap-4 text-sm"><span className="font-medium text-slate-700">{label}</span><span dir="ltr" className="text-slate-600">{formatter.format(value)}{type === 'hartman' ? '٪' : ''}</span></div>
      <div className="h-3 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={maximum} aria-valuenow={value}><div className="h-full rounded-full bg-[#07539b]" style={{ width: `${Math.max(0, Math.min(100, value / maximum * 100))}%` }} /></div>
    </div>)}</div>
    {type === 'scl90' && <p className="mt-6 rounded-xl bg-blue-50 p-4 text-sm leading-7 text-slate-700">این اعداد نتیجه پرسشنامه هستند و به‌تنهایی تشخیص پزشکی محسوب نمی‌شوند. برای تفسیر با متخصص مشورت کنید.</p>}
  </section>;
}
