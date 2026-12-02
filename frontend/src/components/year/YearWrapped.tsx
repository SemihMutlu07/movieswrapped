'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

import type { Locale } from '@/i18n/locales';
import { useI18n } from '@/i18n/I18nProvider';
import { fetchYearWrapped, type YearWrappedPayload } from '@/lib/api';
import { shareUsernamePath } from '@/lib/routes';

type Failure = {
  code: string;
  message: string;
  evidence?: YearWrappedPayload['evidence'];
};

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
  locale,
  initialUsername,
}: {
  locale: Locale;
  initialUsername?: string;
}) {
  const { t } = useI18n();
  const [username, setUsername] = useState(() => readUsername(initialUsername));
  const [draft, setDraft] = useState(username);
  const [payload, setPayload] = useState<YearWrappedPayload | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [loading, setLoading] = useState(Boolean(readUsername(initialUsername)));
  const [elapsed, setElapsed] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const next = readUsername(initialUsername);
    setUsername(next);
    setDraft(next);
  }, [initialUsername]);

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
        return;
      }
    } catch {
      /* dismissed share sheet */
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const stats = payload?.stats;
  const blocked = failure?.evidence?.blocked || failure?.evidence?.attempts || [];

  return (
    <main className="min-h-screen bg-[#14181c] px-4 py-8 text-white sm:px-6 sm:py-12">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00e054]">Movies Wrapped · 2026</p>

        {!username && (
          <form
            className="flex flex-col gap-3 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              const next = draft.trim().replace(/^@/, '').toLowerCase();
              if (/^[a-z0-9_]{1,30}$/.test(next)) {
                window.history.replaceState(null, '', `/${locale}/year?u=${encodeURIComponent(next)}`);
                setUsername(next);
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
              className="min-h-12 flex-1 border border-[#456] bg-[#1b2228] px-3 text-base"
            />
            <button type="submit" className="min-h-12 bg-[#00e054] px-4 font-bold text-[#14181c]">
              {t('landing.username.analyze')}
            </button>
          </form>
        )}

        {loading && (
          <section role="status" aria-live="polite" className="border border-white/10 bg-[#1b2228] p-6">
            <h1 className="text-2xl font-semibold sm:text-3xl">{t('year.loading')}</h1>
            <p className="mt-2 text-sm text-white/70">{username ? `@${username}` : ''} {t('year.loadingDetail')}</p>
            <p className="mt-6 text-4xl font-semibold tabular-nums text-[#00e054]">{elapsed}s</p>
          </section>
        )}

        {failure && (
          <section role="alert" className="border border-[#ff8000]/50 bg-[#1b2228] p-6">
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
                    <li key={`${item.url || 'attempt'}-${index}`} className="border border-white/10 p-3">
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
              <Link href={`/${locale}`} className="min-h-12 border border-white/20 px-4 py-3 text-center text-sm font-semibold">
                {t('year.back')}
              </Link>
              <Link href={`/${locale}`} className="min-h-12 bg-white/10 px-4 py-3 text-center text-sm font-semibold">
                {t('year.zip')}
              </Link>
            </div>
          </section>
        )}

        {payload?.source === 'rss' && (
          <p role="note" className="border border-[#ff8000]/60 bg-[#1b2228] p-4 text-sm leading-6 text-white/85">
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

        {payload?.source === 'unavailable' && (
          <section role="note" className="border border-[#ff8000]/60 bg-[#1b2228] p-6">
            <h1 className="text-2xl font-semibold">@{payload.username}</h1>
            <p className="mt-3 text-lg">{t('year.unavailableTitle')}</p>
            <p className="mt-2 text-sm leading-6 text-white/80">{payload.message || t('year.unavailableBody', { user: payload.username })}</p>
            <Link href={`/${locale}`} className="mt-4 inline-block min-h-12 bg-white/10 px-4 py-3 text-sm font-semibold">
              {t('year.zip')}
            </Link>
          </section>
        )}

        {payload && stats && stats.entry_count === 0 && payload.source !== 'unavailable' && (
          <section className="border border-white/10 bg-[#1b2228] p-6">
            <h1 className="text-2xl font-semibold">@{payload.username}</h1>
            <p className="mt-3 text-lg">{t('year.emptyTitle')}</p>
            <p className="mt-2 text-sm text-white/70">{payload.source === 'rss' ? t('year.sourceRss') : t('year.emptyBody')}</p>
            {payload.stored && <p className="mt-2 text-sm text-white/60">{t('year.stored')}</p>}
            <Link href={`/${locale}`} className="mt-4 inline-block min-h-12 bg-white/10 px-4 py-3 text-sm font-semibold">
              {t('year.zip')}
            </Link>
          </section>
        )}

        {payload && stats && stats.entry_count > 0 && (
          <section className="flex flex-col gap-6">
            <header>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">
                {stats.entry_count}
                <span className="mt-2 block text-lg font-medium text-white/70 sm:text-2xl">
                  {t('year.films')} · @{payload.username}
                </span>
              </h1>
              <p className="mt-3 text-sm text-white/60">
                {payload.source === 'rss'
                  ? t('year.sourceRss')
                  : payload.stored
                    ? t('year.stored')
                    : (payload.cached ? t('year.cached') : t('year.live'))}
                {typeof payload.fetch_ms === 'number' ? ` · ${payload.fetch_ms} ms` : ''}
                {payload.source !== 'rss' && payload.page_count ? ` · ${payload.page_count} ${t('year.pages')}` : ''}
              </p>
            </header>

            <div className={`grid grid-cols-1 gap-3 ${typeof stats.rewatch_count === 'number' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
              <article className="border border-white/10 bg-[#1b2228] p-4">
                <p className="text-xs uppercase tracking-wider text-white/50">{t('year.average')}</p>
                <p className="mt-2 text-3xl font-semibold">{stats.average_rating ?? '—'}</p>
              </article>
              {typeof stats.rewatch_count === 'number' && (
                <article className="border border-white/10 bg-[#1b2228] p-4">
                  <p className="text-xs uppercase tracking-wider text-white/50">{t('year.rewatches')}</p>
                  <p className="mt-2 text-3xl font-semibold">{stats.rewatch_count}</p>
                </article>
              )}
              <article className="border border-white/10 bg-[#1b2228] p-4">
                <p className="text-xs uppercase tracking-wider text-white/50">{t('year.busiest')}</p>
                <p className="mt-2 text-3xl font-semibold">{stats.busiest_month ?? '—'}</p>
              </article>
            </div>

            {!!stats.top_rated?.length && (
              <section>
                <h2 className="text-lg font-semibold">{t('year.topRated')}</h2>
                <ol className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {stats.top_rated.map((film) => (
                    <li key={`${film.film_url || film.title}-${film.watch_date || ''}`} className="flex gap-3 border border-white/10 bg-[#1b2228] p-3">
                      {film.poster_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={film.poster_url} alt="" className="h-24 w-16 object-cover" />
                      ) : (
                        <div className="h-24 w-16 bg-white/5" />
                      )}
                      <div>
                        <p className="font-semibold">{film.title}</p>
                        <p className="text-sm text-[#00e054]">{film.rating ?? '—'}</p>
                        {film.watch_date && <p className="text-xs text-white/50">{film.watch_date}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <div className="flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={() => void share()} className="min-h-12 bg-[#00e054] px-4 font-bold text-[#14181c] sm:w-fit">
                {copied ? t('year.copied') : t('year.share')}
              </button>
              {payload.source === 'rss' && (
                <Link href={`/${locale}`} className="min-h-12 border border-white/20 px-4 py-3 text-center text-sm font-semibold sm:w-fit">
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
