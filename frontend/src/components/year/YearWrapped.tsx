'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

import { YearStoryDeck } from '@/components/year/YearStoryDeck';
import { deriveWrapStatus } from '@/lib/story-year/wrapStatus';
import { storyCopy } from '@/lib/story-year/storyCopy';
import { THEMES } from '@/lib/story-lab/variant';
import { useI18n } from '@/i18n/I18nProvider';
import { trackEvent } from '@/lib/analytics';
import { fetchYearWrapped, type YearWrappedPayload } from '@/lib/api';
import { shareUsernamePath } from '@/lib/routes';
import { yearWrapState } from '@/lib/yearWrapState';

import '@/components/story-lab/story-lab.css';
import '@/components/year/year-story.css';

type Failure = {
  code: string;
  message: string;
  evidence?: YearWrappedPayload['evidence'];
};

function YearWelcomeShell({ username }: { username: string }) {
  const { locale } = useI18n();
  const copy = storyCopy(locale);
  const theme = THEMES.ink;
  return (
    <div className="year-player" data-testid="year-welcome" data-beat="01-intro">
      <div className="year-player-stage">
        <article
          className="slab-card"
          lang={locale}
          data-card="01-intro"
          data-frame="story"
          style={{
            ['--bg' as string]: theme.bg,
            ['--fg' as string]: theme.fg,
            ['--hi' as string]: theme.hi,
            ['--hi2' as string]: theme.hi2,
          }}
        >
          <div className="slab-body">
            <p className="slab-kicker hi">{copy.welcome}</p>
            <h2 className="slab-h1">
              {username ? (
                <span
                  className="slab-username"
                  style={{ fontSize: `clamp(16px, ${(82 / Math.max(username.length, 8)).toFixed(2)}cqw, 64px)` }}
                >{username}</span>
              ) : null}
              <span className="slab-suffix">2026</span>
            </h2>
            {username ? <p className="slab-kicker">@{username} · {copy.tap}</p> : null}
          </div>
        </article>
      </div>
    </div>
  );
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
  const copyRef = useRef(t);
  copyRef.current = t;
  const viewTracked = useRef(false);
  // First render must match the static HTML, which has no URL to read: only
  // the prop counts until mount. ?u= and /u/<name> are read in the effect.
  const [username, setUsername] = useState(() => (initialUsername ? readUsername(initialUsername) : ''));
  const [urlRead, setUrlRead] = useState(Boolean(initialUsername));
  const [draft, setDraft] = useState(username);
  const [payload, setPayload] = useState<YearWrappedPayload | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);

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
    if (!username || !/^[a-z0-9_]{1,30}$/.test(username)) {
      return;
    }
    const controller = new AbortController();
    setPayload(null);
    setFailure(null);
    fetchYearWrapped(username, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setPayload(data);
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const err = error as { code?: string; message?: string; evidence?: YearWrappedPayload['evidence']; name?: string };
        if (err.name === 'AbortError') return;
        setFailure({
          code: err.code || 'scrape_failed',
          message: err.message || copyRef.current('year.failedTitle'),
          evidence: err.evidence,
        });
      });
    return () => controller.abort();
  }, [username]);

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

  const stats = payload?.stats;
  const blocked = failure?.evidence?.blocked || failure?.evidence?.attempts || [];
  const wrapState = payload ? yearWrapState(payload) : null;
  const waitingForDiary = !payload && !failure && (!urlRead || Boolean(username));

  return (
    <main
      data-year-state={wrapState || 'idle'}
      className="min-h-screen overflow-x-clip bg-[#14181c] px-4 py-8 text-white sm:px-6 sm:py-12"
    >
      {waitingForDiary ? <YearWelcomeShell username={username} /> : null}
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

        {payload?.source === 'rss' && deriveWrapStatus(payload) !== 'preparing' && (
          <div role="note" className="rounded-2xl border border-[#ff8000]/40 bg-[#ff8000]/10 p-4 text-sm leading-6 text-white">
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
            <Link href="/upload" className="mt-3 inline-block min-h-12 bg-[#00e054] px-4 py-3 text-sm font-bold text-[#14181c]">
              {t('year.zip')}
            </Link>
          </div>
        )}

        {payload?.stored && yearWrapState(payload) === 'ready' ? (
          <p className="text-sm text-[#9ab]">{t('year.stored')}</p>
        ) : null}
      </div>
      {payload ? (
        <div className="mx-auto mt-6 w-full max-w-6xl">
          <YearStoryDeck payload={payload} onShare={() => { void share(); }} ctaLabel={t('year.zip')} />
        </div>
      ) : null}
    </main>
  );
}
