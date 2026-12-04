import { describe, expect, it } from 'vitest';
import { needsZipFallback, normalizeError } from './errors';

describe('normalizeError', () => {
  it('maps scrape_blocked to ZIP fallback', () => {
    const err = Object.assign(new Error('blocked'), { code: 'scrape_blocked' });
    const normalized = normalizeError(err);
    expect(normalized.reason).toBe('scrape_blocked');
    expect(needsZipFallback(normalized.reason)).toBe(true);
  });

  it('maps backend unreachable network failures', () => {
    const normalized = normalizeError(new TypeError('Failed to fetch'));
    expect(normalized.reason).toBe('backend_unreachable');
  });
});
