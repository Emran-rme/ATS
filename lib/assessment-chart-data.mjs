import questions from './assessment-questions.json' with { type: 'json' };

const hollandLabels = { R: 'عمل‌گرا', I: 'جست‌وجوگر', A: 'هنری', S: 'اجتماعی', E: 'کارآفرین', C: 'قراردادی' };
const sclLabels = { SOM: 'جسمانی‌سازی', 'O-C': 'وسواس فکری و عملی', OC: 'وسواس فکری و عملی', INT: 'حساسیت بین‌فردی', DEP: 'افسردگی', ANX: 'اضطراب', HOS: 'پرخاشگری', PHOB: 'ترس مرضی', PAR: 'افکار پارانوئیدی', PSY: 'روان‌پریشی', AD: 'پرسش‌های تکمیلی' };
export const chartColors = ['#07539b', '#14b8a6', '#f59e0b', '#a855f7', '#ef6478', '#3b82f6', '#8b9e44', '#ec8b56', '#7886d7', '#64748b'];

export function assessmentChartEntries(type, result) {
  let entries = [];
  if (type === 'hartman') entries = (result.percentages || []).map((value, index) => ({ label: 'گزینه ' + (index + 1), value, maximum: 100, count: result.counts?.[index] }));
  if (type === 'holland') entries = Object.entries(result.scores || {}).map(([key, value]) => ({ label: hollandLabels[key] || key, detail: key, value, maximum: 40 }));
  if (type === 'scl90') entries = Object.entries(result.dimensions || {}).map(([key, value]) => ({ label: sclLabels[key] || key, value, maximum: 4 }));
  if (type === 'leadership') entries = Object.entries(result.scores || {}).map(([key, value]) => ({ label: key, value, maximum: questions.leadership.filter(item => item.dimension === key).length || 1 }));
  return entries.filter(item => Number.isFinite(item.value));
}
