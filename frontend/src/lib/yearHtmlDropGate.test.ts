import { describe, expect, it, vi } from 'vitest';

import { DROP_AT } from '@/components/year/DropCountdown';

import {
  YEAR_HTML_DROP_AT,
  YEAR_HTML_DROP_GATE_SCRIPT,
  shouldRedirectYearHtml,
  yearHtmlJoinPath,
} from './yearHtmlDropGate';

const BEFORE = YEAR_HTML_DROP_AT - 1;
const AT_DROP = YEAR_HTML_DROP_AT;

function runBoot(input: {
  hostname: string;
  pathname: string;
  search?: string;
  now: number;
}) {
  const replace = vi.fn();
  const location = {
    hostname: input.hostname,
    pathname: input.pathname,
    search: input.search ?? '',
    replace,
  };
  const date = { now: () => input.now };
  new Function('location', 'Date', YEAR_HTML_DROP_GATE_SCRIPT)(location, date);
  return replace;
}

describe('year.html drop gate', () => {
  it('uses the same drop instant as the waitlist clock', () => {
    expect(YEAR_HTML_DROP_AT).toBe(DROP_AT);
    expect(YEAR_HTML_DROP_GATE_SCRIPT).toContain(String(YEAR_HTML_DROP_AT));
  });

  it('blocks production /year.html before launch and opens at the drop', () => {
    for (const hostname of ['movieswrapped.com', 'www.movieswrapped.com', 'movieswrapped.netlify.app']) {
      expect(shouldRedirectYearHtml({ hostname, pathname: '/year.html', now: BEFORE })).toBe(true);
      expect(shouldRedirectYearHtml({ hostname, pathname: '/year.html', now: AT_DROP })).toBe(false);
      expect(runBoot({ hostname, pathname: '/year.html', search: '?u=semihmutsuz', now: BEFORE })).toHaveBeenCalledWith(
        '/join?u=semihmutsuz',
      );
      expect(runBoot({ hostname, pathname: '/year.html', search: '?u=semihmutsuz', now: AT_DROP })).not.toHaveBeenCalled();
    }
  });

  it('does not gate pretty /year, so the #235 unlock still opens wraps', () => {
    expect(shouldRedirectYearHtml({
      hostname: 'movieswrapped.com',
      pathname: '/year',
      now: BEFORE,
    })).toBe(false);
    expect(runBoot({
      hostname: 'movieswrapped.com',
      pathname: '/year',
      search: '?u=semihmutsuz',
      now: BEFORE,
    })).not.toHaveBeenCalled();
  });

  it('keeps deploy previews and local year.html usable before launch', () => {
    for (const hostname of [
      'deploy-preview-292--movieswrapped.netlify.app',
      'cursor-year-html-drop-gate-5b2c--movieswrapped.netlify.app',
      'localhost',
      '127.0.0.1',
    ]) {
      expect(shouldRedirectYearHtml({ hostname, pathname: '/year.html', now: BEFORE })).toBe(false);
      expect(runBoot({ hostname, pathname: '/year.html', now: BEFORE })).not.toHaveBeenCalled();
    }
  });

  it('sends a blocked visit to /join and keeps the query string', () => {
    expect(yearHtmlJoinPath('')).toBe('/join');
    expect(yearHtmlJoinPath('?u=ada&lang=en')).toBe('/join?u=ada&lang=en');
  });
});
