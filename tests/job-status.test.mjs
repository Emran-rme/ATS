import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptsResume } from '../lib/job-status.mjs';

test('only jobs under resume review accept applications', () => {
  assert.equal(acceptsResume('در حال بررسی رزومه ها'), true);
  assert.equal(acceptsResume('در حال بررسی رزومه‌ها'), true);
  assert.equal(acceptsResume('انتشار آگهی'), false);
  assert.equal(acceptsResume('رد شده'), false);
  assert.equal(acceptsResume(null), false);
});
