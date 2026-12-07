import 'server-only';
import PDFDocument from 'pdfkit';
import bidiFactory from 'bidi-js';
import path from 'node:path';
import { assessmentChartEntries, chartColors } from './assessment-chart-data.mjs';

const titles = { hartman: 'هارتمن', scl90: 'SCL-90', holland: 'هالند', leadership: 'سبک رهبری' };

function circleChart(document, entries, centerX, centerY, radius, donut) {
  const total = entries.reduce((sum, item) => sum + Math.max(0, item.value), 0);
  if (!total) document.circle(centerX, centerY, radius).fill('#e2e8f0');
  else {
    let angle = -Math.PI / 2;
    entries.forEach((item, index) => {
      const proportion = Math.max(0, item.value) / total;
      if (!proportion) return;
      const next = angle + proportion * Math.PI * 2;
      if (proportion >= 1 - 1e-10) document.circle(centerX, centerY, radius).fill(chartColors[index % chartColors.length]);
      else {
        const startX = centerX + radius * Math.cos(angle), startY = centerY + radius * Math.sin(angle);
        const endX = centerX + radius * Math.cos(next), endY = centerY + radius * Math.sin(next);
        document.path(`M ${centerX} ${centerY} L ${startX} ${startY} A ${radius} ${radius} 0 ${proportion > 0.5 ? 1 : 0} 1 ${endX} ${endY} Z`).fill(chartColors[index % chartColors.length]);
      }
      angle = next;
    });
  }
  if (donut) document.circle(centerX, centerY, radius * 0.66).fill('#ffffff');
}

export async function assessmentPdf(entry) {
  const result = JSON.parse(entry.result);
  const entries = assessmentChartEntries(entry.assessment_type, result);
  const bidi = bidiFactory();
  const visual = value => {
    const text = String(value || '');
    return bidi.getReorderedString(text, bidi.getEmbeddingLevels(text)).replace(/[\u0600-\u06ff]+/gu, word => Array.from(word).reverse().join(''));
  };
  const document = new PDFDocument({ size: 'A4', margin: 45 });
  const chunks = [];
  document.on('data', chunk => chunks.push(chunk));
  const complete = new Promise((resolve, reject) => { document.on('end', () => resolve(Buffer.concat(chunks))); document.on('error', reject); });
  document.registerFont('Persian', path.join(process.cwd(), 'app/fonts/KalamehWeb-Regular.ttf'));
  document.font('Persian').fillColor('#18344c').fontSize(18).text(visual('نتیجه آزمون ' + titles[entry.assessment_type]), 45, 45, { width: 505, align: 'right' });
  document.fontSize(11).text(visual('نام کارجو: ' + entry.name), 45, 78, { width: 505, align: 'right' });
  document.text('Application ID: ' + entry.application_id, 45, 98, { width: 505, align: 'left' });
  document.text('Completed (UTC): ' + new Date(entry.completed_at).toISOString(), 45, 116, { width: 505, align: 'left' });
  if (entry.assessment_type === 'holland' && result.code) document.text('Holland code: ' + result.code, 45, 134);
  if (entry.assessment_type === 'scl90') document.text(['GSI', 'PST', 'PSDI'].map(key => key + ': ' + result[key.toLowerCase()]).join('    '), 45, 134);
  circleChart(document, entries, 180, 237, 67, false);
  circleChart(document, entries, 405, 237, 67, true);
  document.fillColor('#18344c').fontSize(11).text(visual('نمودار دایره‌ای'), 110, 314, { width: 140, align: 'center' });
  document.text(visual('نمودار دونات'), 335, 314, { width: 140, align: 'center' });
  document.fontSize(12).text(visual('نمودار میله‌ای و راهنمای رنگ‌ها'), 45, 348, { width: 505, align: 'right' });
  entries.forEach((item, index) => {
    const y = 374 + index * 29;
    const width = Math.max(0, Math.min(1, item.value / item.maximum)) * 190;
    document.roundedRect(65, y + 13, 190, 7, 3).fill('#e2e8f0');
    if (width > 0) document.roundedRect(65, y + 13, width, 7, Math.min(3, width / 2)).fill(chartColors[index % chartColors.length]);
    document.fillColor(chartColors[index % chartColors.length]).circle(45, y + 16, 4).fill();
    document.fillColor('#18344c').fontSize(9).text(String(Number(item.value.toFixed(2))) + (entry.assessment_type === 'hartman' ? '%' : ' / ' + item.maximum), 65, y, { width: 190, align: 'left', lineBreak: false });
    document.text(visual(item.label + (item.detail ? ' (' + item.detail + ')' : '')), 270, y + 2, { width: 280, align: 'right', lineBreak: false });
  });
  const notesY = 385 + entries.length * 29;
  if (entry.assessment_type !== 'hartman') document.fontSize(9).text(visual('نمودارهای دایره‌ای نسبت اعداد را نشان می‌دهند؛ معیار تشخیص یا شدت نیستند.'), 45, notesY, { width: 505, align: 'right' });
  if (entry.assessment_type === 'scl90') document.fontSize(9).text(visual('این پرسشنامه تشخیص پزشکی یا معیار پذیرش و رد شغلی نیست؛ برای تفسیر با متخصص مشورت کنید.'), 45, notesY + 22, { width: 505, align: 'right' });
  document.end();
  return complete;
}
