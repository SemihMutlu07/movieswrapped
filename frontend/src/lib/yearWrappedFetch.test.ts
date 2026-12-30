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

  it('retries a busy server and then shows the wrap', async () => {
    vi.useFakeTimers();
    let calls = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      calls += 1;
      if (calls < 3) return new Response('{}', { status: calls === 1 ? 503 : 429 });
      return new Response(JSON.stringify({ ok: true, state: 'ready', username: 'ada', stats: { entry_count: 1 }, entries: [{ title: 'Heat' }] }), { status: 200 });
    });
    const result = fetchYearWrapped('ada');
    await vi.runAllTimersAsync();
    expect(yearWrapState(await result)).toBe('ready');
    vi.useRealTimers();
  });

  it('never says "being prepared" when the server did not answer', async () => {
    vi.useFakeTimers();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).includes('/api/')) throw new TypeError('network');
      return new Response('missing', { status: 404 });
    });
    const result = expect(fetchYearWrapped('ada')).rejects.toMatchObject({ code: 'wrap_unavailable' });
    await vi.runAllTimersAsync();
    await result;
    vi.useRealTimers();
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

  it('gives up after about a minute and then says the wrap did not load', async () => {
    vi.useFakeTimers();
    vi.spyOn(globalThis, 'fetch').mockImplementation((_input, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));
    const result = expect(fetchYearWrapped('ada')).rejects.toMatchObject({ code: 'wrap_unavailable' });
    await vi.advanceTimersByTimeAsync(70_000);
    await result;
    vi.useRealTimers();
  });
});
