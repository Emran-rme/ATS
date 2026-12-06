const reviewStatus = 'در حال بررسی رزومه ها';

export function acceptsResume(status) {
  return typeof status === 'string' && status.trim().replace(/\u200c/g, ' ').replace(/\s+/g, ' ') === reviewStatus;
}
