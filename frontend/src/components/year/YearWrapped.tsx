'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

import { YearStoryDeck } from '@/components/year/YearStoryDeck';
import { deriveWrapStatus } from '@/lib/story-year/wrapStatus';
import { FILM_TWIN_CARD_ID, isFilmTwinPreview } from '@/lib/story-year/filmTwin';
import { withFilmTwinPreview } from '@/lib/story-year/filmTwinPreview';
import { useI18n } from '@/i18n/I18nProvider';
import { trackEvent } from '@/lib/analytics';
import { fetchYearWrapped, type YearWrappedPayload } from '@/lib/api';
import { shareUsernamePath } from '@/lib/routes';
import { yearWrapState } from '@/lib/yearWrapState';

type Failure = {
  code: string;
  message: string;
  evidence?: YearWrappedPayload['evidence'];
};

const DISPLAY = {
  fontFamily: 'var(--font-fraunces), "Iowan Old Style", Palatino, Georgia, serif',
} as const;

const CARD = 'rounded-2xl border border-white/10 bg-white/[0.04]';

function readUsername(initial?: string): string {
  if (initial) return initial.trim().replace(/^@/, '').toLowerCase();
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  const fromQuery = (params.get('u') || params.get('username') || '').trim().replace(/^@/, '').toLowerCase();
  if (/^[a-z0-9_]{1,30}$/.test(fromQuery)) return fromQuery;
  const match = window.location.pathname.match(/\/u\/([a-z0-9_]{1,30})\/?$/i);
  return match ? match[1].toLowerCase() : '';
}

export default function YearWrapped({
  initialUsername,
}: {
  initialUsername?: string;
}) {
  const { t, locale, ready } = useI18n();
  const copyRef = useRef(t);
  copyRef.current = t;
  const viewTracked = useRef(false);
  // First render must match the static HTML, which has no URL to read: only
  // the prop counts until mount. ?u= and /u/<name> are read in the effect.
  const [username, setUsername] = useState(() => (initialUsername ? readUsername(initialUsername) : ''));
  const [urlRead, setUrlRead] = useState(Boolean(initialUsername));
  const [twinPreview, setTwinPreview] = useState(false);
  const [draft, setDraft] = useState(username);
  const [payload, setPayload] = useState<YearWrappedPayload | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [loading, setLoading] = useState(Boolean(initialUsername));
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const next = readUsername(initialUsername);
    setUsername(next);
    setDraft(next);
    setTwinPreview(isFilmTwinPreview(window.location.search));
    setUrlRead(true);
  }, [initialUsername]);

  useEffect(() => {
    // Once, after the visitor's language is known (it is part of the event).
    if (!ready || viewTracked.current) return;
    const name = readUsername(initialUsername);
    if (!/^[a-z0-9_]{1,30}$/.test(name)) return;
    viewTracked.current = true;
    trackEvent('year_viewed', {
      surface: initialUsername ? 'prepared_profile' : 'year',
      locale,
    });
  }, [initialUsername, locale, ready]);

  useEffect(() => {
    if (!loading) return;
    const started = performance.now();
    const id = window.setInterval(() => setElapsed(Math.round((performance.now() - started) / 1000)), 250);
    return () => window.clearInterval(id);
  }, [loading]);

  useEffect(() => {
    if (!username || !/^[a-z0-9_]{1,30}$/.test(username)) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setPayload(null);
    setFailure(null);
    setElapsed(0);
    fetchYearWrapped(username, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setPayload(data);
          setLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const err = error as { code?: string; message?: string; evidence?: YearWrappedPayload['evidence']; name?: string };
        if (err.name === 'AbortError') return;
        if (twinPreview) {
          setPayload(withFilmTwinPreview(null));
          setLoading(false);
          return;
        }
        setFailure({
          code: err.code || 'scrape_failed',
          message: err.message || copyRef.current('year.failedTitle'),
          evidence: err.evidence,
        });
        setLoading(false);
      });
    return () => controller.abort();
  }, [username, twinPreview]);

  async function share() {
    const name = payload?.username || username;
    const url = `${window.location.origin}${shareUsernamePath(name)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `@${name} · 2026`, url });
        trackEvent('share_link_succeeded', { surface: 'year', method: 'system_share' });
        return;
      }
    } catch {
      /* dismissed share sheet */
    }
    try {
      await navigator.clipboard.writeText(url);
      trackEvent('share_link_succeeded', { surface: 'year', method: 'clipboard' });
    } catch {
      trackEvent('share_link_failed', { surface: 'year', method: 'clipboard', reason: 'clipboard_unavailable' });
    }
  }

  const shown = twinPreview
    ? (payload ? withFilmTwinPreview(payload) : (loading ? null : withFilmTwinPreview(null)))
    : payload;
  const stats = shown?.stats;
  const blocked = failure?.evidence?.blocked || failure?.evidence?.attempts || [];
  const wrapState = shown ? yearWrapState(shown) : null;

  return (
    <main
      data-year-state={wrapState || (loading ? 'loading' : 'idle')}
      className="min-h-screen overflow-x-clip bg-[#14181c] px-4 py-8 text-white sm:px-6 sm:py-12"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#678]">Movies Wrapped · 2026</p>

        {urlRead && !username && (
          <form
            className="flex flex-col gap-3 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              const next = draft.trim().replace(/^@/, '').toLowerCase();
              if (/^[a-z0-9_]{1,30}$/.test(next)) {
                window.history.replaceState(null, '', `/year?u=${encodeURIComponent(next)}`);
                setUsername(next);
                trackEvent('year_viewed', { surface: 'year', locale });
              }
            }}
          >
            <label className="sr-only" htmlFor="year-username">{t('landing.username.title')}</label>
            <input
              id="year-username"
              name="username"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="semihmutsuz"
              className="min-h-12 flex-1 rounded-none border border-[#456] bg-[#1b2228] px-3 text-base text-white placeholder:text-[#678] focus:outline-none focus:ring-2 focus:ring-[#00e054]/70"
            />
            <button type="submit" className="min-h-12 bg-[#00e054] px-4 text-sm font-bold text-[#14181c]">
              {t('landing.username.analyze')}
            </button>
          </form>
        )}

        {loading && (
          <section role="status" aria-live="polite" className={`${CARD} p-6`}>
            <h1 className="text-2xl font-black italic leading-none" style={DISPLAY}>{t('year.loading')}</h1>
            <p className="mt-3 text-sm text-[#9ab]">{username ? `@${username}` : ''} {t('year.loadingDetail')}</p>
            <p className="mt-6 text-5xl font-black italic tabular-nums leading-none text-[#00e054]" style={DISPLAY}>{elapsed}s</p>
          </section>
        )}

        {failure && (
          <section role="alert" className="rounded-2xl border border-[#ff8000]/50 bg-[#ff8000]/10 p-6">
            <h1 className="text-2xl font-semibold">
              {failure.code === 'user_not_found' && t('year.notFoundTitle')}
              {failure.code === 'private_diary' && t('year.privateTitle')}
              {failure.code === 'scrape_blocked' && t('year.blockedTitle')}
              {failure.code === 'rate_limited' && t('year.rateTitle')}
              {failure.code === 'timeout' && t('year.timeoutTitle')}
              {failure.code === 'wrap_unavailable' && t('year.loadFailedTitle')}
              {!['user_not_found', 'private_diary', 'scrape_blocked', 'rate_limited', 'timeout', 'wrap_unavailable'].includes(failure.code) && t('year.failedTitle')}
            </h1>
            <p className="mt-3 text-sm leading-6 text-white/80">
              {failure.code === 'user_not_found' && t('year.notFoundBody')}
              {failure.code === 'private_diary' && t('year.privateBody')}
              {failure.code === 'scrape_blocked' && t('year.blockedBody')}
              {failure.code === 'rate_limited' && t('year.rateBody')}
              {failure.code === 'timeout' && t('year.timeoutBody')}
              {failure.code === 'wrap_unavailable' && t('year.loadFailedBody')}
              {!['user_not_found', 'private_diary', 'scrape_blocked', 'rate_limited', 'timeout', 'wrap_unavailable'].includes(failure.code) && failure.message}
            </p>
            {blocked.length > 0 && (
              <div className="mt-5">
                <h2 className="text-sm font-semibold text-white/70">{t('year.evidence')}</h2>
                <ul className="mt-2 space-y-3 text-xs leading-5 text-white/75">
                  {blocked.map((item, index) => (
                    <li key={`${item.url || 'attempt'}-${index}`} className="rounded-2xl border border-white/10 bg-black/30 p-3">
                      <p>HTTP {item.http_status ?? '—'} · {item.page_title || 'no title'}</p>
                      {item.cf_ray && <p>cf-ray {item.cf_ray}{item.cf_mitigated ? ` · ${item.cf_mitigated}` : ''}</p>}
                      {item.fetcher && <p>{item.fetcher}</p>}
                      {item.url && <p className="break-all">{item.url}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {failure.code === 'wrap_unavailable' ? (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-6 min-h-12 w-full bg-[#00e054] px-4 py-3 text-sm font-bold text-[#14181c] sm:w-auto"
              >
                {t('year.tryAgain')}
              </button>
            ) : (
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href="/upload" className="min-h-12 border border-[#456] px-4 py-3 text-center text-sm font-semibold text-[#9ab]">
                {t('year.back')}
              </Link>
              <Link href="/upload" className="min-h-12 bg-[#00e054] px-4 py-3 text-center text-sm font-bold text-[#14181c]">
                {t('year.zip')}
              </Link>
            </div>
            )}
          </section>
        )}

        {shown?.source === 'rss' && deriveWrapStatus(shown) !== 'preparing' && (
          <div role="note" className="rounded-2xl border border-[#ff8000]/40 bg-[#ff8000]/10 p-4 text-sm leading-6 text-white">
            {stats && stats.entry_count > 0 && shown.coverage?.partial && t('year.rssPartial', {
              count: stats.entry_count,
              oldest: shown.coverage.oldest_watch || '—',
              newest: shown.coverage.newest_watch || '—',
            })}
            {stats && stats.entry_count > 0 && !shown.coverage?.partial && t('year.rssComplete', {
              count: stats.entry_count,
              oldest: shown.coverage?.oldest_watch || '—',
              newest: shown.coverage?.newest_watch || '—',
            })}
            {stats && stats.entry_count === 0 && t('year.rssEmpty', { feed: shown.coverage?.feed_items || 0 })}
            <Link href="/upload" className="mt-3 inline-block min-h-12 bg-[#00e054] px-4 py-3 text-sm font-bold text-[#14181c]">
              {t('year.zip')}
            </Link>
          </div>
        )}

        {shown?.stored && yearWrapState(shown) === 'ready' ? (
          <p className="text-sm text-[#9ab]">{t('year.stored')}</p>
        ) : null}
      </div>
      {shown ? (
        <div className="mx-auto mt-6 w-full max-w-6xl">
          <YearStoryDeck
            payload={shown}
            onShare={() => { void share(); }}
            ctaLabel={t('year.zip')}
            initialBeat={twinPreview ? FILM_TWIN_CARD_ID : null}
            startPaused={twinPreview}
          />
        </div>
      ) : null}
    </main>
  );
}
