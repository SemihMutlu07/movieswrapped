import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchYearWrapped } from './api';

describe('fetchYearWrapped static diary', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reads /year-wrapped/2026/<user>.json and does not call TMDB', async () => {
    const urls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      urls.push(String(input));
      return new Response(JSON.stringify({
        ok: true,
        username: 'semihmutsuz',
        year: 2026,
        source: 'diary_html',
        stats: { entry_count: 165, top_rated: [{ title: 'Heat', poster_url: null }] },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });

    const data = await fetchYearWrapped('SemihMutsuz');

    expect(data.source).toBe('diary_html');
    expect(data.stats?.top_rated?.[0]?.poster_url).toBeNull();
    expect(urls).toEqual(['/year-wrapped/2026/semihmutsuz.json']);
  });

  it('falls back to the year API without a per-film TMDB search', async () => {
    const urls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      urls.push(url);
      if (url.startsWith('/year-wrapped/')) {
        return new Response('missing', { status: 404 });
      }
      return new Response(JSON.stringify({
        ok: true,
        username: 'nobody',
        year: 2026,
        source: 'unavailable',
        stats: { entry_count: 0, rewatch_count: null, rewatch_known: false, top_rated: [] },
        entries: [],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });

    const data = await fetchYearWrapped('nobody');

    expect(data.source).toBe('unavailable');
    expect(urls[0]).toBe('/year-wrapped/2026/nobody.json');
    expect(urls.some((url) => url.includes('/api/year-wrapped'))).toBe(true);
    expect(urls.some((url) => url.includes('/api/tmdb') || url.includes('themoviedb.org'))).toBe(false);
  });
});
