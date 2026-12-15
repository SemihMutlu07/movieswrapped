'use client';

import { useEffect, useRef, useState } from 'react';

import { useI18n } from '@/i18n/I18nProvider';
import type { MessageKey } from '@/i18n/catalogs';
import { trackEvent } from '@/lib/analytics';
import { fetchYearTeaser, joinWaitlist, type WaitlistJoin, type YearTeaser } from '@/lib/api';
import {
  attributionEventProps,
  readAttribution,
  waitlistJoinFields,
  type SignupAttribution,
} from '@/lib/signupAttribution';
import FitUsername from './FitUsername';
import InviteModal from './InviteModal';

const USERNAME_RE = /^[a-z0-9_]{1,30}$/;
const HEARD_OPTIONS: { value: string; label: MessageKey }[] = [
  { value: 'google', label: 'join.heard.google' },
  { value: 'chatgpt', label: 'join.heard.chatgpt' },
  { value: 'x', label: 'join.heard.x' },
  { value: 'instagram', label: 'join.heard.instagram' },
  { value: 'tiktok', label: 'join.heard.tiktok' },
  { value: 'letterboxd', label: 'join.heard.letterboxd' },
  { value: 'friend', label: 'join.heard.friend' },
  { value: 'other', label: 'join.heard.other' },
];

type Step = 'username' | 'email' | 'done';

// Same look as the waitlist emails: Anton poster type, orange film strip,
// green ticket with confetti.
const DISPLAY = { fontFamily: 'var(--font-anton), Impact, "Arial Narrow Bold", sans-serif' };
const CONFETTI = ['#ff8000', '#40bcf4', '#ffffff', '#00c030', '#ff5a8a'];

function FilmStrip() {
  return (
    <div aria-hidden="true" className="flex justify-between bg-[#050607] px-2 py-[7px]">
      {Array.from({ length: 15 }, (_, i) => (
        <span key={i} className="h-[11px] w-[18px] rounded-[2px] bg-[#e9e2d0]" />
      ))}
    </div>
  );
}

function Confetti({ seed }: { seed: number }) {
  return (
    <div aria-hidden="true" className="flex justify-between px-1 py-2.5">
      {Array.from({ length: 16 }, (_, i) => {
        const n = (i * 7 + seed) % 5;
        const size = 6 + ((i * 5 + seed) % 3) * 3;
        return (
          <span
            key={i}
            className="block motion-safe:animate-[confetti-pop_.5s_ease-out_both]"
            style={{
              width: size,
              height: size,
              marginTop: (i + seed) % 2 ? 0 : 8,
              borderRadius: n % 2 ? '50%' : 2,
              background: CONFETTI[n],
              animationDelay: `${(i % 8) * 40}ms`,
            }}
          />
        );
      })}
    </div>
  );
}
type Failure = { code: string; message: string } | null;

function cleanUsername(value: string): string {
  return value.trim().replace(/^@/, '').toLowerCase();
}

function currentAttribution(): SignupAttribution {
  return readAttribution({
    search: window.location.search,
    referrer: document.referrer,
    language: navigator.language || '',
    cookie: document.cookie,
    pathname: window.location.pathname,
  });
}

export default function WaitlistSignup() {
  const { t, locale, ready } = useI18n();
  const viewTracked = useRef(false);
  const [step, setStep] = useState<Step>('username');
  const [draft, setDraft] = useState('');
  const [username, setUsername] = useState('');
  const [teaser, setTeaser] = useState<YearTeaser | null>(null);
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure>(null);
  const [joined, setJoined] = useState<WaitlistJoin | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [heardFrom, setHeardFrom] = useState('');
  const [heardDetail, setHeardDetail] = useState('');

  useEffect(() => {
    // Once, after the visitor's language is known (it is part of the event).
    if (!ready || viewTracked.current) return;
    viewTracked.current = true;
    trackEvent('waitlist_viewed', { locale, ...attributionEventProps(currentAttribution()) });
  }, [locale, ready]);

  async function checkUsername(event: React.FormEvent) {
    event.preventDefault();
    const next = cleanUsername(draft);
    if (!USERNAME_RE.test(next)) {
      setFailure({ code: 'invalid_username', message: t('join.error.invalidUsername') });
      trackEvent('waitlist_username_checked', { outcome: 'invalid' });
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      setTeaser(await fetchYearTeaser(next));
      setUsername(next);
      setStep('email');
      trackEvent('waitlist_username_checked', { outcome: 'found' });
    } catch (error) {
      const code = (error as { code?: string }).code || 'request_failed';
      if (code === 'user_not_found') {
        setFailure({ code, message: t('join.error.notFound', { username: next }) });
        trackEvent('waitlist_username_checked', { outcome: 'not_found' });
      } else if (code === 'rate_limited') {
        setFailure({ code, message: t('join.error.rateLimited') });
        trackEvent('waitlist_username_checked', { outcome: 'rate_limited' });
      } else {
        // The feed could not be read right now. A real person can still join.
        setTeaser(null);
        setUsername(next);
        setStep('email');
        trackEvent('waitlist_username_checked', { outcome: 'unread' });
      }
    } finally {
      setBusy(false);
    }
  }

  async function join(event: React.FormEvent) {
    event.preventDefault();
    const attr = currentAttribution();
    const fields = waitlistJoinFields(attr, heardFrom, heardDetail);
    if (!consent) {
      setFailure({ code: 'consent_required', message: t('join.error.consent') });
      trackEvent('waitlist_join_failed', {
        reason: 'consent_required',
        ...attributionEventProps(attr, fields.heard_from),
      });
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      const joinedResult = await joinWaitlist({ username, email: email.trim(), consent, locale, ...fields });
      setJoined(joinedResult);
      setStep('done');
      trackEvent('waitlist_joined', {
        already_joined: Boolean(joinedResult.already_joined),
        has_position: typeof joinedResult.position === 'number',
        locale,
        ...attributionEventProps(attr, fields.heard_from),
        source: joinedResult.source || attr.source,
      });
    } catch (error) {
      const code = (error as { code?: string }).code || 'request_failed';
      const messages: Record<string, string> = {
        invalid_email: t('join.error.email'),
        consent_required: t('join.error.consent'),
        user_not_found: t('join.error.notFound', { username }),
        rate_limited: t('join.error.rateLimited'),
      };
      setFailure({ code, message: messages[code] || t('join.error.unavailable') });
      trackEvent('waitlist_join_failed', {
        reason: code,
        ...attributionEventProps(attr, fields.heard_from),
      });
    } finally {
      setBusy(false);
    }
  }

  const teaserCount = teaser && teaser.film_count > 0 ? teaser.film_count : null;
  const teaserLine = teaser
    ? t('join.teaser.none')
    : t('join.teaser.unknown');

  const inputClass =
    'min-h-14 w-full rounded-md border border-[#2c3440] bg-[#202830] px-4 text-lg text-white placeholder:text-white/30 focus:border-[#40bcf4] focus:outline-none';
  const bigButton = (color: 'green' | 'orange') =>
    `min-h-14 w-full rounded-md px-6 text-2xl uppercase tracking-wide transition active:translate-y-px disabled:opacity-60 ${
      color === 'green' ? 'bg-[#00c030] text-white hover:bg-[#00d636]' : 'bg-[#ff8000] text-[#14181c] hover:bg-[#ff9020]'
    }`;

  return (
    <main className="min-h-screen bg-[#14181c] px-4 pb-10 pt-20 text-white sm:px-6 sm:py-16">
      <style>{'@keyframes confetti-pop{from{opacity:0;transform:translateY(-10px) scale(.4)}to{opacity:1;transform:none}}'}</style>
      <div className="mx-auto flex w-full max-w-xl flex-col gap-7">
        {step !== 'done' && (
          <header className="overflow-hidden rounded-lg">
            <FilmStrip />
            <div className="bg-[linear-gradient(135deg,#ff8000_0%,#ff5a1f_100%)] px-6 pb-8 pt-7 sm:px-8">
              <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#14181c]">{t('join.kicker')}</p>
              {step === 'email' && (
                <span className="mt-3 block"><FitUsername username={username} className="text-white" /></span>
              )}
              <h1
                style={DISPLAY}
                className={`uppercase leading-[0.98] text-[#14181c] ${step === 'email' ? 'mt-2 text-3xl sm:text-4xl' : 'mt-3 text-4xl sm:text-5xl'}`}
              >
                {t('join.title')}
              </h1>
              {step === 'username' ? (
                <p className="mt-2 text-lg font-semibold text-[#14181c]/80">{t('join.tagline')}</p>
              ) : null}
            </div>
            <FilmStrip />
          </header>
        )}

        {step === 'username' && (
          <form onSubmit={checkUsername} className="flex flex-col gap-3" noValidate>
            <p className="text-base leading-7 text-[#99aabb]">{t('join.subtitle')}</p>
            <label htmlFor="join-username" className="mt-2 text-sm font-semibold">{t('join.username.label')}</label>
            <div className="relative">
              <span aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-white/40">@</span>
              <input
                id="join-username"
                name="username"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="semihmutsuz"
                aria-invalid={failure ? true : undefined}
                aria-describedby={failure ? 'join-error' : undefined}
                className={`${inputClass} pl-9`}
              />
            </div>
            <p className="text-sm text-white/50">{t('join.username.hint')}</p>
            <button type="submit" disabled={busy} style={DISPLAY} className={`mt-2 ${bigButton('green')}`}>
              {busy ? t('join.username.checking') : t('join.username.submit')}
            </button>
          </form>
        )}

        {step === 'email' && (
          <form onSubmit={join} className="flex flex-col gap-5" noValidate>
            <section role="status" className="text-center">
              {teaserCount !== null ? (
                <>
                  <p style={DISPLAY} className="text-[clamp(96px,30vw,150px)] leading-[0.9] text-[#00c030]">
                    {teaserCount}
                    {teaser?.capped ? '+' : ''}
                  </p>
                  <p style={DISPLAY} className="mt-1 text-xl uppercase tracking-[0.2em] text-white">
                    {t(teaserCount === 1 && !teaser?.capped ? 'join.teaser.labelOne' : 'join.teaser.label')}
                  </p>
                </>
              ) : (
                <p className="rounded-md bg-[#202830] p-5 text-lg leading-snug text-white">{teaserLine}</p>
              )}
            </section>

            <div className="flex flex-col gap-2">
              <label htmlFor="join-email" className="text-sm font-semibold">{t('join.email.label')}</label>
              <input
                id="join-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={failure?.code === 'invalid_email' ? true : undefined}
                aria-describedby={failure ? 'join-error' : undefined}
                className={inputClass}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="join-heard" className="text-sm font-semibold">
                {t('join.heard.label')}{' '}
                <span className="font-normal text-white/50">({t('join.heard.optional')})</span>
              </label>
              <select
                id="join-heard"
                name="heard_from"
                value={heardFrom}
                onChange={(event) => setHeardFrom(event.target.value)}
                className={inputClass}
              >
                <option value="">{t('join.heard.optional')}</option>
                {HEARD_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{t(option.label)}</option>
                ))}
              </select>
              {heardFrom === 'other' && (
                <>
                  <label htmlFor="join-heard-detail" className="text-sm font-semibold">{t('join.heard.detail')}</label>
                  <input
                    id="join-heard-detail"
                    name="heard_from_detail"
                    value={heardDetail}
                    maxLength={80}
                    autoComplete="off"
                    onChange={(event) => setHeardDetail(event.target.value)}
                    placeholder={t('join.heard.detailPlaceholder')}
                    className={inputClass}
                  />
                </>
              )}
            </div>

            <label className="flex items-start gap-3 text-sm leading-6 text-[#99aabb]">
              <input
                type="checkbox"
                name="consent"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-1 h-5 w-5 shrink-0 accent-[#00c030]"
              />
              <span>
                {t('join.consent')}{' '}
                <a
                  href="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#40bcf4] underline underline-offset-4"
                >
                  {t('join.privacyLink')}
                </a>
              </span>
            </label>

            <button type="submit" disabled={busy} style={DISPLAY} className={bigButton('green')}>
              {busy ? t('join.email.saving') : t('join.email.submit')}
            </button>
            <button
              type="button"
              onClick={() => { setStep('username'); setFailure(null); }}
              className="min-h-11 self-center text-sm font-semibold text-[#99aabb] underline underline-offset-4"
            >
              {t('join.email.back')}
            </button>
          </form>
        )}

        {step === 'done' && joined && (
          <section role="status" className="flex flex-col">
            <Confetti seed={1} />
            <div className="rounded-xl bg-[linear-gradient(135deg,#00d636_0%,#00a82a_100%)] px-6 pb-6 pt-7 sm:px-8">
              <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#0b2a14]">{t('join.done.ticket')}</p>
              <h2 style={DISPLAY} className="mt-3 leading-none">
                <span className="block text-4xl uppercase text-[#0b2a14] sm:text-5xl">
                  {joined.already_joined ? t('join.done.alreadyIn') : t('join.done.in')}
                </span>{' '}
                <span className="mt-1 block"><FitUsername username={joined.username} className="text-white" /></span>
              </h2>
              <div className="mt-6 flex items-end justify-between gap-3 border-t-2 border-dashed border-[#0b2a14]/45 pt-4">
                <span className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#0b2a14]">{t('join.done.seat')}</span>
                {joined.position ? (
                  <span style={DISPLAY} className="whitespace-nowrap text-4xl leading-none text-[#0b2a14] sm:text-5xl">
                    {t('join.done.position', { position: joined.position })}
                  </span>
                ) : null}
              </div>
            </div>
            <Confetti seed={3} />
            <p style={DISPLAY} className="mt-5 text-center text-2xl uppercase leading-snug tracking-wide text-white">
              {t('join.done.body')}
            </p>
            <button
              type="button"
              onClick={() => { setInviteOpen(true); trackEvent('invite_opened', { surface: 'waitlist' }); }}
              style={DISPLAY}
              className={`mt-6 ${bigButton('orange')}`}
            >
              {t('join.share.button')}
            </button>
            <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} />
          </section>
        )}

        {failure && (
          <p id="join-error" role="alert" className="rounded-md border border-[#ff8000]/60 bg-[#202830] p-4 text-sm leading-6 text-white/90">
            {failure.message}
          </p>
        )}
      </div>
    </main>
  );
}
