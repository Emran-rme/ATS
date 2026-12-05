import 'server-only';
import PDFDocument from 'pdfkit';
import bidiFactory from 'bidi-js';
import path from 'node:path';

const titles = { hartman: 'هارتمن', scl90: 'SCL-90', holland: 'هالند', leadership: 'سبک رهبری' };

export async function assessmentPdf(entry) {
  const result = JSON.parse(entry.result);
  const bidi = bidiFactory();
  const visual = value => {
    const text = String(value || '');
    return bidi.getReorderedString(text, bidi.getEmbeddingLevels(text)).replace(/[\u0600-\u06ff]+/gu, word => Array.from(word).reverse().join(''));
  };
  const document = new PDFDocument({ size: 'A4', margin: 50 });
  const chunks = [];
  document.on('data', chunk => chunks.push(chunk));
  const complete = new Promise((resolve, reject) => { document.on('end', () => resolve(Buffer.concat(chunks))); document.on('error', reject); });
  document.registerFont('Persian', path.join(process.cwd(), 'app/fonts/KalamehWeb-Regular.ttf'));
  document.font('Persian').fontSize(18).text(visual('نتیجه آزمون ' + titles[entry.assessment_type]), { align: 'right' });
  document.moveDown().fontSize(12).text(visual('نام کارجو: ' + entry.name), { align: 'right' });
  document.text('Application ID: ' + entry.application_id, { align: 'left' });
  document.text('Completed (UTC): ' + new Date(entry.completed_at).toISOString(), { align: 'left' });
  document.moveDown();
  if (entry.assessment_type === 'hartman') result.percentages.forEach((value, index) => document.text('Group ' + (index + 1) + ': ' + value.toFixed(2) + '%'));
  if (entry.assessment_type === 'holland') document.text('Holland code: ' + result.code);
  const scores = result.scores || result.dimensions || {};
  for (const [key, value] of Object.entries(scores)) document.text(key + ': ' + value);
  if (entry.assessment_type === 'scl90') for (const key of ['gsi', 'pst', 'psdi']) document.text(key.toUpperCase() + ': ' + result[key]);
  document.end();
  return complete;
}
