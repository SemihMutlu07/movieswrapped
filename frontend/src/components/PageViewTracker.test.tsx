import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';

const posthogMocks = vi.hoisted(() => ({
  captureEvent: vi.fn(),
  initPostHog: vi.fn(),
  flushQueue: vi.fn(),
}));

const nav = vi.hoisted(() => ({
  pathname: '/results',
  search: 'source=test',
}));

vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(nav.search),
}));

vi.mock('@/lib/posthog', () => posthogMocks);

import PageViewTracker, { pageViewProperties } from './PageViewTracker';

describe('PageViewTracker default-on analytics', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
    nav.pathname = '/results';
    nav.search = 'source=test';
  });

  it('initializes, flushes, and captures on mount', () => {
    render(<PageViewTracker />);

    expect(posthogMocks.initPostHog).toHaveBeenCalledOnce();
    expect(posthogMocks.flushQueue).toHaveBeenCalledOnce();
    expect(posthogMocks.captureEvent).toHaveBeenCalledWith('$pageview', {
      path: '/results',
      search: 'source=test',
    });
  });

  it('marks a prepared profile without the username', () => {
    nav.pathname = '/u/semihmutsuz';
    nav.search = '';
    render(<PageViewTracker />);

    expect(posthogMocks.captureEvent).toHaveBeenCalledWith('$pageview', {
      path: '/u/:user',
      search: '',
      entry: 'prepared_profile',
    });
    expect(JSON.stringify(posthogMocks.captureEvent.mock.calls)).not.toContain('semihmutsuz');
  });

  it('marks the year page and drops the username query', () => {
    expect(pageViewProperties('/year', 'u=semihmutsuz&from=ig')).toEqual({
      path: '/year',
      search: 'from=ig',
      entry: 'year',
    });
  });

  it('marks the waitlist and drops an email query', () => {
    expect(pageViewProperties('/join', 'from=ig&email=fan@example.com')).toEqual({
      path: '/join',
      search: 'from=ig',
      entry: 'waitlist',
    });
  });

  it('marks language landings and keeps only the answer-engine name', () => {
    expect(pageViewProperties('/es', '', 'https://www.perplexity.ai/search?q=letterboxd')).toEqual({
      path: '/es',
      search: '',
      entry: 'landing',
      ai_referrer: 'perplexity',
    });
    expect(pageViewProperties('/tr', '').entry).toBe('waitlist');
    expect(pageViewProperties('/join', '', 'https://chatgpt.com/c/abc').ai_referrer).toBe('chatgpt');
    expect(pageViewProperties('/', '', 'https://google.com/search?q=wrapped').ai_referrer).toBeUndefined();
    expect(JSON.stringify(pageViewProperties('/zh-tw', '', 'https://chatgpt.com/c/secret'))).not.toContain('secret');
  });
});
