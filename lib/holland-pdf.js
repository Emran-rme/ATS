import 'server-only';
import PDFDocument from 'pdfkit';
import bidiFactory from 'bidi-js';
import path from 'node:path';

export async function hollandPdf(payload, profileId) {
  const result = JSON.parse(payload.assessment.result);
  const bidi = bidiFactory();
  const visual = value => {
    const text = String(value || '');
    return bidi.getReorderedString(text, bidi.getEmbeddingLevels(text)).replace(/[\u0600-\u06ff]+/gu, word => Array.from(word).reverse().join(''));
  };
  const doc = new PDFDocument({ size: 'A4', margin: 54, info: { Title: 'Holland assessment' } });
  const chunks = [];
  doc.on('data', chunk => chunks.push(chunk));
  const complete = new Promise((resolve, reject) => { doc.on('end', () => resolve(Buffer.concat(chunks))); doc.on('error', reject); });
  doc.registerFont('Persian', path.join(process.cwd(), 'app/fonts/KalamehWeb-Regular.ttf'));
  doc.font('Persian').fontSize(20).fillColor('#07539b').text(visual('نتیجه آزمون هالند'), { align: 'right' });
  doc.moveDown().fontSize(12).fillColor('#222222').text('Candidate:');
  doc.text(visual(payload.name), { align: 'right' });
  doc.text('Email: ' + payload.email, { align: 'left' });
  doc.text('SharePoint profile ID: ' + profileId, { align: 'left' });
  doc.text('Completed (UTC): ' + payload.assessment.completed_at, { align: 'left' });
  doc.moveDown().fontSize(15).text('Holland code: ' + result.code, { align: 'left' });
  doc.moveDown().fontSize(12);
  for (const [label, key] of [['Realistic', 'R'], ['Investigative', 'I'], ['Artistic', 'A'], ['Social', 'S'], ['Enterprising', 'E'], ['Conventional', 'C']]) doc.text(label + ': ' + result.scores[key]);
  doc.end();
  return complete;
}
