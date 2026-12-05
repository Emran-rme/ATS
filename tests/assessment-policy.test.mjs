import test from 'node:test';
import assert from 'node:assert/strict';
import { requiredAssessments } from '../lib/assessment-policy.mjs';

test('کارشناسان، کارمندان و کارگران دو آزمون دارند', () => {
  for (const level of ['کارشناس', 'كارمند', 'کارمند ارشد', 'كارشناس\u200cارشد', 'کارگر']) {
    assert.deepEqual(requiredAssessments(level), ['scl90', 'hartman']);
  }
});

test('سایر سطوح هر چهار آزمون را دارند', () => {
  assert.deepEqual(requiredAssessments('مدیر'), ['scl90', 'hartman', 'holland', 'leadership']);
});

test('سطح نامشخص به اشتباه تعیین تکلیف نمی‌شود', () => {
  assert.equal(requiredAssessments(''), null);
  assert.equal(requiredAssessments(null), null);
});
