'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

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
const LABEL = 'text-[10px] font-bold uppercase leading-tight tracking-normal text-neutral-400';

function ratingText(rating: number | null | undefined): string {
  if (typeof rating !== 'number' || !Number.isFinite(rating) || rating <= 0) return '—';
  return String(rating);
}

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
  const viewTracked = useRef(false);
  // First render must match the static HTML, which has no URL to read: only
  // the prop counts until mount. ?u= and /u/<name> are read in the effect.
  const [username, setUsername] = useState(() => (initialUsername ? readUsername(initialUsername) : ''));
  const [urlRead, setUrlRead] = useState(Boolean(initialUsername));
  const [draft, setDraft] = useState(username);
  const [payload, setPayload] = useState<YearWrappedPayload | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [loading, setLoading] = useState(Boolean(initialUsername));
  const [elapsed, setElapsed] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const next = readUsername(initialUsername);
    setUsername(next);
    setDraft(next);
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
        setFailure({
          code: err.code || 'scrape_failed',
          message: err.message || t('year.failedTitle'),
          evidence: err.evidence,
        });
        setLoading(false);
      });
    return () => controller.abort();
  }, [username, t]);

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
      setCopied(true);
      trackEvent('share_link_succeeded', { surface: 'year', method: 'clipboard' });
    } catch {
      setCopied(false);
      trackEvent('share_link_failed', { surface: 'year', method: 'clipboard', reason: 'clipboard_unavailable' });
    }
  }

  const stats = payload?.stats;
  const blocked = failure?.evidence?.blocked || failure?.evidence?.attempts || [];
  const wrapState = payload ? yearWrapState(payload) : null;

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
              {!['user_not_found', 'private_diary', 'scrape_blocked', 'rate_limited', 'timeout'].includes(failure.code) && t('year.failedTitle')}
            </h1>
            <p className="mt-3 text-sm leading-6 text-white/80">
              {failure.code === 'user_not_found' && t('year.notFoundBody')}
              {failure.code === 'private_diary' && t('year.privateBody')}
              {failure.code === 'scrape_blocked' && t('year.blockedBody')}
              {failure.code === 'rate_limited' && t('year.rateBody')}
              {failure.code === 'timeout' && t('year.timeoutBody')}
              {!['user_not_found', 'private_diary', 'scrape_blocked', 'rate_limited', 'timeout'].includes(failure.code) && failure.message}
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
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href="/upload" className="min-h-12 border border-[#456] px-4 py-3 text-center text-sm font-semibold text-[#9ab]">
                {t('year.back')}
              </Link>
              <Link href="/upload" className="min-h-12 bg-[#00e054] px-4 py-3 text-center text-sm font-bold text-[#14181c]">
                {t('year.zip')}
              </Link>
            </div>
          </section>
        )}

        {payload?.source === 'rss' && (
          <p role="note" className="rounded-2xl border border-[#ff8000]/40 bg-[#ff8000]/10 p-4 text-sm leading-6 text-white">
            {stats && stats.entry_count > 0 && payload.coverage?.partial && t('year.rssPartial', {
              count: stats.entry_count,
              oldest: payload.coverage.oldest_watch || '—',
              newest: payload.coverage.newest_watch || '—',
            })}
            {stats && stats.entry_count > 0 && !payload.coverage?.partial && t('year.rssComplete', {
              count: stats.entry_count,
              oldest: payload.coverage?.oldest_watch || '—',
              newest: payload.coverage?.newest_watch || '—',
            })}
            {stats && stats.entry_count === 0 && t('year.rssEmpty', { feed: payload.coverage?.feed_items || 0 })}
          </p>
        )}

        {wrapState === 'being_prepared' && payload?.source !== 'unavailable' && (
          <section role="status" className={`${CARD} p-6`}>
            <h1 className="text-2xl font-semibold">@{payload?.username}</h1>
            <p className="mt-3 text-lg">{t('year.preparingTitle')}</p>
            <p className="mt-2 text-sm leading-6 text-white/80">{t('year.preparingBody')}</p>
          </section>
        )}

        {payload?.source === 'unavailable' && (
          <section role="note" className="rounded-2xl border border-[#ff8000]/40 bg-[#ff8000]/10 p-6">
            <h1 className="text-2xl font-semibold">@{payload.username}</h1>
            <p className="mt-3 text-lg">{t('year.unavailableTitle')}</p>
            <p className="mt-2 text-sm leading-6 text-white/80">{payload.message || t('year.unavailableBody', { user: payload.username })}</p>
            <Link href="/upload" className="mt-4 inline-block min-h-12 bg-[#00e054] px-4 py-3 text-sm font-bold text-[#14181c]">
              {t('year.zip')}
            </Link>
          </section>
        )}

        {payload && stats && stats.entry_count === 0 && payload.source !== 'unavailable' && wrapState !== 'being_prepared' && (
          <section className={`${CARD} p-6`}>
            <h1 className="text-2xl font-semibold">@{payload.username}</h1>
            <p className="mt-3 text-lg">{t('year.emptyTitle')}</p>
            <p className="mt-2 text-sm text-white/70">{payload.source === 'rss' ? t('year.sourceRss') : t('year.emptyBody')}</p>
            {payload.stored && <p className="mt-2 text-sm text-white/60">{t('year.stored')}</p>}
            <Link href="/upload" className="mt-4 inline-block min-h-12 bg-[#00e054] px-4 py-3 text-sm font-bold text-[#14181c]">
              {t('year.zip')}
            </Link>
          </section>
        )}

        {payload && stats && stats.entry_count > 0 && (
          <section className="flex flex-col gap-6">
            <header>
              <h1>
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#ff8000]">{t('year.films')}</span>
                <span className="mt-1 block text-[4.25rem] font-black italic leading-[0.8] tracking-[-0.04em] text-white sm:text-[6.5rem]" style={DISPLAY}>
                  {stats.entry_count}
                </span>
                <span className="mt-2 block text-base font-bold not-italic tracking-normal text-neutral-300">@{payload.username}</span>
              </h1>
              <p className="mt-3 text-sm text-[#9ab]">
                {payload.source === 'rss'
                  ? t('year.sourceRss')
                  : payload.stored
                    ? t('year.stored')
                    : (payload.cached ? t('year.cached') : t('year.live'))}
                {typeof payload.fetch_ms === 'number' ? ` · ${payload.fetch_ms} ms` : ''}
                {payload.source !== 'rss' && payload.page_count ? ` · ${payload.page_count} ${t('year.pages')}` : ''}
              </p>
            </header>

            <div className={`grid grid-cols-1 gap-2 ${typeof stats.rewatch_count === 'number' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
              <article className="rounded-2xl bg-black/30 px-3 py-3">
                <p className={LABEL}>{t('year.average')}</p>
                <p className="mt-1.5 text-3xl font-black leading-none tabular-nums text-[#00e054]">{ratingText(stats.average_rating)}</p>
              </article>
              {typeof stats.rewatch_count === 'number' && (
                <article className="rounded-2xl bg-black/30 px-3 py-3">
                  <p className={LABEL}>{t('year.rewatches')}</p>
                  <p className="mt-1.5 text-3xl font-black leading-none tabular-nums text-emerald-300">{stats.rewatch_count}</p>
                </article>
              )}
              <article className="rounded-2xl bg-black/30 px-3 py-3">
                <p className={LABEL}>{t('year.busiest')}</p>
                <p className="mt-1.5 text-3xl font-black leading-none tabular-nums text-orange-300">{stats.busiest_month ?? '—'}</p>
              </article>
            </div>

            {!!stats.top_rated?.length && (
              <section>
                <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#678]">{t('year.topRated')}</h2>
                <ol className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {stats.top_rated.map((film) => (
                    <li key={`${film.film_url || film.title}-${film.watch_date || ''}`} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                      {film.poster_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={film.poster_url} alt="" className="h-24 w-16 rounded-xl border border-white/10 object-cover" />
                      ) : (
                        <div className="h-24 w-16 rounded-xl border border-white/10 bg-black/40" />
                      )}
                      <div>
                        <p className="font-semibold">{film.title}</p>
                        <p className="text-sm text-[#00e054]">{ratingText(film.rating)}</p>
                        {film.watch_date && <p className="text-xs text-white/50">{film.watch_date}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <div className="flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={() => void share()} className="min-h-12 bg-[#00e054] px-5 text-sm font-bold text-[#14181c] sm:w-fit">
                {copied ? t('year.copied') : t('year.share')}
              </button>
              {payload.source === 'rss' && (
                <Link href="/upload" className="min-h-12 border border-[#456] px-4 py-3 text-center text-sm font-semibold text-[#9ab] sm:w-fit">
                  {t('year.zip')}
                </Link>
              )}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
