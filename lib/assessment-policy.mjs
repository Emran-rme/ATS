const individualContributorLevels = new Set([
  'کارشناس',
  'کارمند',
  'کارمند ارشد',
  'کارشناس ارشد',
  'کارگر',
]);

export function requiredAssessments(level) {
  if (typeof level !== 'string' || !level.trim()) return null;
  const normalized = level.normalize('NFKC')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200d\s]+/g, ' ')
    .trim();
  const required = ['scl90', 'hartman'];
  return individualContributorLevels.has(normalized) ? required : [...required, 'holland', 'leadership'];
}
