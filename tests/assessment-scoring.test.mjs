import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreAssessment } from '../lib/assessment-scoring.mjs';
import questions from '../lib/assessment-questions.json' with { type: 'json' };

test('امتیاز هارتمن با تعداد انتخاب هر گزینه محاسبه می‌شود', () => {
  const result = scoreAssessment('hartman', Array(45).fill(1));
  assert.deepEqual(result.counts, [45, 0, 0, 0]);
  assert.equal(result.percentages[0], 100);
});

test('پاسخ‌های حداقل SCL-90 امتیاز صفر دارند', () => {
  const result = scoreAssessment('scl90', Array(90).fill(1));
  assert.equal(result.gsi, 0);
  assert.equal(result.pst, 0);
  assert.equal(result.psdi, 0);
});

test('پاسخ ناقص پذیرفته نمی‌شود', () => {
  assert.throws(() => scoreAssessment('leadership', [1]));
  assert.throws(() => scoreAssessment('hartman', Array(45).fill(5)));
});

test('کلید سبک رهبری مطابق پاسخ‌های معکوس هر بعد اعمال می‌شود', () => {
  const scores = scoreAssessment('leadership', Array(35).fill(1)).scores;
  for (const dimension of ['بعد وظیفه گرایی', 'بعد انسان گرایی']) {
    assert.equal(scores[dimension], questions.leadership.filter(item => item.dimension === dimension && item.scoringType === 'A').length);
  }
});

test('آزمون SCL-90 با پاسخ حداکثری امتیاز چهار دارد', () => {
  const result = scoreAssessment('scl90', Array(90).fill(5));
  assert.equal(result.gsi, 4);
  assert.equal(result.pst, 90);
  assert.equal(result.psdi, 4);
});
