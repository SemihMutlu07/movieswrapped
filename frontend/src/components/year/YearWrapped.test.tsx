import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '@/i18n/I18nProvider';
import YearWrapped from './YearWrapped';

const fetchYearWrapped = vi.hoisted(() => vi.fn());
const analyticsMocks = vi.hoisted(() => ({
  trackEvent: vi.fn(),
}));

vi.mock('@/lib/api', () => ({
  fetchYearWrapped,
}));

vi.mock('@/lib/analytics', () => analyticsMocks);

describe('YearWrapped', () => {
  beforeEach(() => {
    localStorage.setItem('mw_locale', 'tr');
    fetchYearWrapped.mockReset();
    analyticsMocks.trackEvent.mockReset();
  });

  it('shows diary stats from the fetched payload', async () => {
    fetchYearWrapped.mockResolvedValue({
      ok: true,
      cached: false,
      username: 'semihmutsuz',
      year: 2026,
      source: 'diary_html',
      stored: true,
      fetch_ms: 840,
      page_count: 2,
      stats: {
        entry_count: 3,
        rewatch_count: 1,
        rewatch_known: true,
        average_rating: 4.5,
        busiest_month: '2026-03',
        top_rated: [{ title: 'Heat', rating: 5, watch_date: '2026-03-02', film_url: 'https://letterboxd.com/film/heat/', poster_url: 'https://a.ltrbxd.com/resized/film-poster/heat.jpg' }],
      },
      entries: [
        { title: 'Heat', release_year: 1995, watch_date: '2026-03-02', rating: 5, rewatch: false, slug: 'heat', film_url: 'https://letterboxd.com/film/heat/', poster_url: 'https://a.ltrbxd.com/resized/film-poster/heat.jpg' },
        { title: 'Ali: Fear Eats the Soul', release_year: 1974, watch_date: '2026-03-04', rating: 4, rewatch: true, slug: 'ali-fear-eats-the-soul', film_url: 'https://letterboxd.com/film/ali-fear-eats-the-soul/', poster_url: 'https://a.ltrbxd.com/resized/film-poster/ali.jpg' },
        { title: 'Columbus', release_year: 2017, watch_date: '2026-01-02', rating: 4.5, rewatch: false, slug: 'columbus-2017', film_url: 'https://letterboxd.com/film/columbus-2017/', tmdb_poster: '/columbus.jpg' },
      ],
    });

    render(
      <I18nProvider locale="en">
        <YearWrapped initialUsername="semihmutsuz" />
      </I18nProvider>,
    );

    expect(screen.queryByText(/reading your 2026 diary/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByTestId('year-welcome')).toHaveTextContent(/welcome to your wrapped/i);
    const story = await screen.findByTestId('year-story');
    expect(story).toHaveAttribute('data-status', 'tiny');
    expect(story).toHaveAttribute('data-player', 'true');
    expect(story).toHaveAttribute('data-beat', '01-intro');
    expect(story).toHaveTextContent(/welcome to your wrapped/i);
    expect(story).toHaveTextContent('semihmutsuz');
    expect(story).toHaveTextContent('2026');
    expect(story).toHaveTextContent(/3 logs/i);
    expect(story).toHaveTextContent(/3 films/i);
    expect(fetchYearWrapped.mock.calls[0][0]).toBe('semihmutsuz');
    expect(fetchYearWrapped.mock.calls[0][1].aborted).toBe(false);
    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith('year_viewed', {
      surface: 'prepared_profile',
      locale: 'en',
    });
    expect(JSON.stringify(analyticsMocks.trackEvent.mock.calls)).not.toMatch(/semihmutsuz|Heat/);
  });

  it('exposes a being-prepared state without an empty-diary upload prompt', async () => {
    fetchYearWrapped.mockResolvedValue({
      ok: true,
      state: 'being_prepared',
      source: 'pending',
      username: 'quiet',
      year: 2026,
      stats: { entry_count: 0, top_rated: [] },
      entries: [],
    });
    render(
      <I18nProvider locale="en">
        <YearWrapped initialUsername="quiet" />
      </I18nProvider>,
    );
    expect(await screen.findByText(/your 2026 wrap is being prepared/i)).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('data-year-state', 'being_prepared');
    expect(screen.queryByText(/no 2026 diary entries/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /upload a zip instead/i })).not.toBeInTheDocument();
  });

  it('does not show a zero or missing rating as stars', async () => {
    fetchYearWrapped.mockResolvedValue({
      ok: true,
      username: 'semihmutsuz',
      year: 2026,
      source: 'diary_html',
      stored: true,
      stats: {
        entry_count: 3,
        average_rating: 0,
        busiest_month: '2026-01',
        top_rated: [
          { title: 'Unrated', rating: 0, watch_date: '2026-01-01', film_url: 'https://letterboxd.com/film/unrated/' },
          { title: 'Blank', rating: null, watch_date: '2026-01-02', film_url: 'https://letterboxd.com/film/blank/' },
          { title: 'Heat', rating: 4.5, watch_date: '2026-01-03', film_url: 'https://letterboxd.com/film/heat/' },
        ],
      },
      entries: [
        { title: 'Unrated', rating: 0, watch_date: '2026-01-01', slug: 'unrated', film_url: 'https://letterboxd.com/film/unrated/' },
        { title: 'Blank', rating: null, watch_date: '2026-01-02', slug: 'blank', film_url: 'https://letterboxd.com/film/blank/' },
        { title: 'Heat', rating: 4.5, watch_date: '2026-01-03', slug: 'heat', film_url: 'https://letterboxd.com/film/heat/' },
      ],
    });
    render(
      <I18nProvider locale="en">
        <YearWrapped initialUsername="semihmutsuz" />
      </I18nProvider>,
    );
    const story = await screen.findByTestId('year-story');
    expect(story).toHaveTextContent('4.50');
    expect(story.textContent).not.toMatch(/0\.0/);
    expect(story.textContent).not.toMatch(/★/);
    expect(story.querySelector('.slab-stars')).toBeNull();
  });

  it('shows an empty diary without inventing films', async () => {
    fetchYearWrapped.mockResolvedValue({
      ok: true,
      username: 'quiet',
      year: 2026,
      source: 'diary_html',
      stored: true,
      stats: { entry_count: 0, top_rated: [] },
    });
    render(
      <I18nProvider locale="en">
        <YearWrapped initialUsername="quiet" />
      </I18nProvider>,
    );
    expect(await screen.findByRole('note')).toHaveTextContent(/a quiet year/i);
    expect(screen.getByRole('link', { name: /upload a zip instead/i })).toHaveAttribute('href', '/upload');
    expect(screen.queryByText('Heat')).not.toBeInTheDocument();
  });

  it('shows a Cloudflare block with the server evidence', async () => {
    const error = new Error('blocked') as Error & { code: string; evidence: unknown };
    error.code = 'scrape_blocked';
    error.evidence = {
      blocked: [{
        url: 'https://letterboxd.com/semihmutsuz/diary/films/for/2026/',
        http_status: 403,
        cf_ray: 'abc123-CMH',
        cf_mitigated: 'challenge',
        page_title: 'Just a moment...',
        fetcher: 'curl_cffi:safari',
      }],
    };
    fetchYearWrapped.mockRejectedValue(error);

    render(
      <I18nProvider locale="en">
        <YearWrapped initialUsername="semihmutsuz" />
      </I18nProvider>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(/letterboxd blocked this server/i);
    expect(screen.getByText(/abc123-CMH/)).toBeInTheDocument();
    expect(screen.getByText(/Just a moment/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /upload a zip instead/i })).toHaveAttribute('href', '/upload');
    expect(screen.queryByText(/reading your 2026 diary/i)).not.toBeInTheDocument();
  });

  it('shows a partial RSS note and the ZIP fallback', async () => {
    fetchYearWrapped.mockResolvedValue({
      ok: true,
      username: 'semihmutsuz',
      year: 2026,
      source: 'rss',
      fetch_ms: 220,
      coverage: { partial: true, oldest_watch: '2026-08-09', newest_watch: '2026-11-29', feed_items: 54 },
      stats: {
        entry_count: 50,
        rewatch_count: 6,
        average_rating: 3.6,
        busiest_month: '2026-11',
        top_rated: [],
      },
    });
    render(
      <I18nProvider locale="en">
        <YearWrapped initialUsername="semihmutsuz" />
      </I18nProvider>,
    );
    expect(await screen.findByRole('note')).toHaveTextContent(/latest 50 diary entries/i);
    expect(screen.getByRole('note')).toHaveTextContent('2026-08-09');
    expect(screen.getByTestId('year-story')).toHaveAttribute('data-status', 'partial');
    expect(screen.getByRole('link', { name: /upload a zip instead/i })).toHaveAttribute('href', '/upload');
  });

  it('labels a prepared full diary without the RSS note', async () => {
    fetchYearWrapped.mockResolvedValue({
      ok: true,
      username: 'ada',
      year: 2026,
      source: 'diary_html',
      stored: true,
      fetch_ms: 0,
      coverage: { partial: false, diary_entries: 2 },
      stats: {
        entry_count: 2,
        rewatch_count: 0,
        rewatch_known: true,
        average_rating: 4,
        busiest_month: '2026-01',
        top_rated: [],
      },
      entries: [
        { title: 'Heat', watch_date: '2026-01-02', rating: 4, rewatch: false, slug: 'heat' },
        { title: 'Columbus', watch_date: '2026-01-08', rating: 4, rewatch: false, slug: 'columbus-2017' },
      ],
    });
    render(
      <I18nProvider locale="en">
        <YearWrapped initialUsername="ada" />
      </I18nProvider>,
    );
    expect(await screen.findByText(/prepared full 2026 diary/i)).toBeInTheDocument();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('hides rewatch when the diary pages did not say', async () => {
    fetchYearWrapped.mockResolvedValue({
      ok: true,
      username: 'semihmutsuz',
      year: 2026,
      source: 'diary_html',
      stored: true,
      stats: {
        entry_count: 4,
        rewatch_count: null,
        rewatch_known: false,
        average_rating: 3.12,
        busiest_month: '2026-08',
        top_rated: [],
      },
      entries: [
        { title: 'Heat', watch_date: '2026-01-02', rating: 4, rewatch: false, slug: 'heat' },
        { title: 'Columbus', watch_date: '2026-02-02', rating: 3, rewatch: false, slug: 'columbus-2017' },
        { title: 'Aftersun', watch_date: '2026-03-02', rating: 5, rewatch: false, slug: 'aftersun' },
        { title: 'Showing Up', watch_date: '2026-04-02', rating: 4, rewatch: false, slug: 'showing-up' },
      ],
    });
    render(
      <I18nProvider locale="en">
        <YearWrapped initialUsername="semihmutsuz" />
      </I18nProvider>,
    );
    const story = await screen.findByTestId('year-story');
    expect(story).toHaveAttribute('data-status', 'ok');
    expect(story).toHaveTextContent(/logs/i);
    expect(screen.queryByText(/rewatches/i)).not.toBeInTheDocument();
  });

  it('explains a missing diary instead of showing a scrape error', async () => {
    fetchYearWrapped.mockResolvedValue({
      ok: true,
      username: 'nobody',
      year: 2026,
      source: 'unavailable',
      message: 'No prepared 2026 diary for @nobody, and the public RSS could not be read. Upload a Letterboxd ZIP for the full year.',
      stats: { entry_count: 0, top_rated: [] },
    });
    render(
      <I18nProvider locale="en">
        <YearWrapped initialUsername="nobody" />
      </I18nProvider>,
    );
    expect(await screen.findByRole('note')).toHaveTextContent(/your 2026 wrap is being prepared/i);
    expect(screen.queryByRole('link', { name: /upload a zip instead/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('names an unknown username', async () => {
    const error = new Error('missing') as Error & { code: string };
    error.code = 'user_not_found';
    fetchYearWrapped.mockRejectedValue(error);
    render(
      <I18nProvider locale="en">
        <YearWrapped initialUsername="not_a_person" />
      </I18nProvider>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/username not found/i);
  });

  it('records a year share without the profile or film title', async () => {
    fetchYearWrapped.mockResolvedValue({
      ok: true,
      username: 'semihmutsuz',
      year: 2026,
      source: 'diary_html',
      stored: true,
      stats: {
        entry_count: 2,
        rewatch_known: true,
        average_rating: 4,
        busiest_month: '2026-01',
        top_rated: [{ title: 'Heat', rating: 5 }],
      },
      entries: [
        { title: 'Heat', watch_date: '2026-01-02', rating: 5, rewatch: false, slug: 'heat' },
        { title: 'Columbus', watch_date: '2026-02-02', rating: 3, rewatch: false, slug: 'columbus-2017' },
      ],
    });
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, share });
    render(
      <I18nProvider locale="en">
        <YearWrapped initialUsername="semihmutsuz" />
      </I18nProvider>,
    );
    const next = await screen.findByRole('button', { name: 'Next story' });
    for (let step = 0; step < 16 && !screen.queryByRole('button', { name: /share the story/i }); step += 1) {
      fireEvent.click(next);
    }
    fireEvent.click(await screen.findByRole('button', { name: /share the story/i }));
    await waitFor(() => {
      expect(analyticsMocks.trackEvent).toHaveBeenCalledWith('share_link_succeeded', {
        surface: 'year',
        method: 'system_share',
      });
    });
    expect(JSON.stringify(analyticsMocks.trackEvent.mock.calls)).not.toMatch(/semihmutsuz|Heat/);
  });

  it('keeps the share step when the language changes', async () => {
    fetchYearWrapped.mockResolvedValue({
      ok: true,
      username: 'ada',
      year: 2026,
      source: 'diary_html',
      stored: true,
      stats: { entry_count: 1, rewatch_known: false, average_rating: 4, top_rated: [] },
      entries: [{ title: 'Heat', watch_date: '2026-01-02', rating: 4, rewatch: false, slug: 'heat' }],
    });
    render(
      <I18nProvider locale="en">
        <YearWrapped initialUsername="ada" />
      </I18nProvider>,
    );
    const next = await screen.findByRole('button', { name: 'Next story' });
    for (let step = 0; step < 12 && screen.getByTestId('year-story').getAttribute('data-beat') !== 'share'; step += 1) {
      fireEvent.click(next);
    }
    expect(screen.getByTestId('year-story')).toHaveAttribute('data-beat', 'share');
    fireEvent.click(screen.getByRole('button', { name: 'Turkish' }));
    expect(screen.getByTestId('year-story')).toHaveAttribute('data-beat', 'share');
    expect(fetchYearWrapped).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Hikâyeyi paylaş' })).toBeInTheDocument();
  });

  it('opens on a welcome summary and continues the story without a loading card', async () => {
    let resolveFetch: ((value: unknown) => void) | undefined;
    fetchYearWrapped.mockReturnValue(new Promise((resolve) => {
      resolveFetch = resolve;
    }));
    render(
      <I18nProvider locale="en">
        <YearWrapped initialUsername="semihmutsuz" />
      </I18nProvider>,
    );
    expect(screen.queryByText(/reading your 2026 diary/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/public diary pages/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('data-year-state', 'idle');
    expect(screen.getByTestId('year-welcome')).toHaveTextContent(/welcome to your wrapped/i);
    expect(screen.getByTestId('year-welcome')).toHaveTextContent('semihmutsuz');
    expect(screen.getByTestId('year-welcome')).toHaveTextContent('2026');
    expect(screen.queryByTestId('year-story')).not.toBeInTheDocument();

    resolveFetch?.({
      ok: true,
      username: 'semihmutsuz',
      year: 2026,
      source: 'diary_html',
      stored: true,
      stats: {
        entry_count: 3,
        rewatch_count: 1,
        rewatch_known: true,
        average_rating: 4.5,
        busiest_month: '2026-03',
        top_rated: [{ title: 'Heat', rating: 5, watch_date: '2026-03-02', film_url: 'https://letterboxd.com/film/heat/', poster_url: 'https://a.ltrbxd.com/resized/film-poster/heat.jpg' }],
      },
      entries: [
        { title: 'Heat', release_year: 1995, watch_date: '2026-03-02', rating: 5, rewatch: false, slug: 'heat', film_url: 'https://letterboxd.com/film/heat/', poster_url: 'https://a.ltrbxd.com/resized/film-poster/heat.jpg' },
        { title: 'Ali: Fear Eats the Soul', release_year: 1974, watch_date: '2026-03-04', rating: 4, rewatch: true, slug: 'ali-fear-eats-the-soul', film_url: 'https://letterboxd.com/film/ali-fear-eats-the-soul/', poster_url: 'https://a.ltrbxd.com/resized/film-poster/ali.jpg' },
        { title: 'Columbus', release_year: 2017, watch_date: '2026-01-02', rating: 4.5, rewatch: false, slug: 'columbus-2017', film_url: 'https://letterboxd.com/film/columbus-2017/', tmdb_poster: '/columbus.jpg' },
      ],
    });

    const story = await screen.findByTestId('year-story');
    expect(screen.queryByTestId('year-welcome')).not.toBeInTheDocument();
    expect(story).toHaveAttribute('data-beat', '01-intro');
    expect(story).toHaveTextContent(/welcome to your wrapped/i);
    expect(story).toHaveTextContent('semihmutsuz');
    expect(story).toHaveTextContent('2026');
    expect(story).toHaveTextContent(/3 logs · 3 films · 4.5 average/i);
    expect(screen.queryByText(/reading your 2026 diary/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/counted and lined up/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next story' }));
    expect(screen.getByTestId('year-story')).not.toHaveAttribute('data-beat', '01-intro');
    expect(screen.getByTestId('year-story')).toHaveTextContent(/different films|logs/i);
  });

  it('keeps the welcome shell visible while English is applied over the static HTML', () => {
    const css = readFileSync(resolve(__dirname, '../../app/globals.css'), 'utf8');
    expect(css).toMatch(/html\[data-mw-locale-pending\] body \{\s*visibility: hidden;/);
    expect(css).toMatch(/html\[data-mw-locale-pending\] \[data-testid="year-welcome"\]/);
    expect(css).toMatch(/html\[data-mw-locale-pending\] \[data-testid="year-story"\]/);
    expect(css).toMatch(/\[data-testid="year-story"\] \{\s*visibility: visible;/);
  });

  it('records an in-page year lookup without the username', () => {
    fetchYearWrapped.mockReturnValue(new Promise(() => undefined));
    render(
      <I18nProvider locale="en">
        <YearWrapped />
      </I18nProvider>,
    );
    fireEvent.change(screen.getByLabelText(/letterboxd username/i), { target: { value: 'ada' } });
    fireEvent.click(screen.getByRole('button', { name: /wrap my year/i }));
    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith('year_viewed', {
      surface: 'year',
      locale: 'en',
    });
    expect(JSON.stringify(analyticsMocks.trackEvent.mock.calls)).not.toContain('ada');
  });
});
