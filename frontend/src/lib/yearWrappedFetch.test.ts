import { afterEach, describe, expect, it, vi } from 'vitest';

import { API_BASE, fetchYearWrapped } from './api';
import { yearWrapState } from './yearWrapState';

describe('fetchYearWrapped', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reads the backend year API before the static JSON file', async () => {
    const urls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      urls.push(String(input));
      return new Response(JSON.stringify({
        ok: true,
        state: 'ready',
        username: 'semihmutsuz',
        year: 2026,
        source: 'diary_html',
        store: 'supabase',
        stats: { entry_count: 165, top_rated: [{ title: 'Heat', poster_url: 'https://a.ltrbxd.com/heat.jpg', poster_source: 'letterboxd' }] },
        entries: [{ title: 'Heat', poster_url: 'https://a.ltrbxd.com/heat.jpg' }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });

    const data = await fetchYearWrapped('SemihMutsuz');

    expect(data.store).toBe('supabase');
    expect(yearWrapState(data)).toBe('ready');
    expect(data.stats?.top_rated?.[0]?.poster_url).toBe('https://a.ltrbxd.com/heat.jpg');
    expect(urls).toEqual([`${API_BASE}/api/year-wrapped?username=semihmutsuz&year=2026`]);
    expect(urls.some((url) => url.includes('/api/tmdb') || url.includes('themoviedb.org'))).toBe(false);
  });

  it('uses the static JSON file when the API has no diary yet', async () => {
    const urls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      urls.push(url);
      if (url.includes('/api/year-wrapped')) {
        return new Response(JSON.stringify({
          ok: true,
          state: 'being_prepared',
          username: 'ada',
          year: 2026,
          source: 'pending',
          stats: { entry_count: 0, top_rated: [] },
          entries: [],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({
        ok: true,
        username: 'ada',
        year: 2026,
        source: 'diary_html',
        stats: { entry_count: 4, top_rated: [{ title: 'Heat', poster_url: 'https://a.ltrbxd.com/heat.jpg' }] },
        entries: [{ title: 'Heat' }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });

    const data = await fetchYearWrapped('ada');

    expect(yearWrapState(data)).toBe('ready');
    expect(data.stats?.entry_count).toBe(4);
    expect(urls[0]).toBe(`${API_BASE}/api/year-wrapped?username=ada&year=2026`);
    expect(urls[1]).toBe('/year-wrapped/2026/ada.json');
  });

  it('returns being_prepared when neither store has a diary', async () => {
    const urls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      urls.push(url);
      if (url.includes('/api/year-wrapped')) {
        return new Response(JSON.stringify({
          ok: true,
          state: 'being_prepared',
          username: 'nobody',
          year: 2026,
          source: 'pending',
          stats: { entry_count: 0, rewatch_count: null, rewatch_known: false, top_rated: [] },
          entries: [],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('missing', { status: 404 });
    });

    const data = await fetchYearWrapped('nobody');

    expect(yearWrapState(data)).toBe('being_prepared');
    expect(data.state).toBe('being_prepared');
    expect(urls.some((url) => url.includes('/api/tmdb') || url.includes('themoviedb.org'))).toBe(false);
  });
});
