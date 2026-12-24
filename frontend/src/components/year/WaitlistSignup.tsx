'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type { JoinKey } from '@/i18n/joinCatalogs';
import { useJoinI18n } from '@/i18n/JoinI18n';
import { trackEvent } from '@/lib/analytics';
import { suggestEmail } from '@/lib/emailTypo';
import { fetchYearTeaser, joinWaitlist, type WaitlistJoin, type YearTeaser } from '@/lib/api';
import {
  attributionEventProps,
  readAttribution,
  waitlistJoinFields,
  type SignupAttribution,
} from '@/lib/signupAttribution';
import DropCountdown, { dropKey, useAfterDrop } from './DropCountdown';
import FitUsername from './FitUsername';
import InviteModal from './InviteModal';

const USERNAME_RE = /^[a-z0-9_]{1,30}$/;
const HEARD_OPTIONS: { value: string; label: JoinKey }[] = [
  { value: 'google', label: 'join.heard.google' },
  { value: 'chatgpt', label: 'join.heard.chatgpt' },
  { value: 'x', label: 'join.heard.x' },
  { value: 'instagram', label: 'join.heard.instagram' },
  { value: 'tiktok', label: 'join.heard.tiktok' },
  { value: 'letterboxd', label: 'join.heard.letterboxd' },
  { value: 'friend', label: 'join.heard.friend' },
  { value: 'other', label: 'join.heard.other' },
];

// Same accounts as FOLLOW in backend/app/services/mailer.py. `id` is what analytics sees.
const FOLLOW_LINKS = [
  { id: 'instagram_berdan', network: 'Instagram', handle: '@berdan4real', href: 'https://www.instagram.com/berdan4real/' },
  { id: 'instagram_semih', network: 'Instagram', handle: '@semihmutsuz', href: 'https://www.instagram.com/semihmutsuz/' },
  { id: 'letterboxd_semih', network: 'Letterboxd', handle: '@semihmutsuz', href: 'https://letterboxd.com/semihmutsuz/' },
] as const;

type Step = 'username' | 'email' | 'done';

/** Lilac paper ticket that leans toward the pointer. */
function Ticket({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  function lean(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    ref.current?.style.setProperty('--ry', `${x * 18}deg`);
    ref.current?.style.setProperty('--rx', `${-y * 14}deg`);
    ref.current?.style.setProperty('--gx', `${x * 70}`);
  }
  function rest() {
    for (const name of ['--ry', '--rx', '--gx']) ref.current?.style.removeProperty(name);
  }
  return (
    <div className="mwj-ticket-wrap mwj-in" style={{ '--i': 2 } as React.CSSProperties} onPointerMove={lean} onPointerLeave={rest} onPointerCancel={rest}>
      <div ref={ref} className="mwj-ticket">{children}</div>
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
  const { t: tBase, locale, ready } = useJoinI18n();
  const afterDrop = useAfterDrop();
  const t: typeof tBase = (key, values) => tBase(dropKey(key, afterDrop), values);
  const viewTracked = useRef(false);
  const [step, setStep] = useState<Step>('username');
  const [draft, setDraft] = useState('');
  const [username, setUsername] = useState('');
  const [teaser, setTeaser] = useState<YearTeaser | null>(null);
  const [email, setEmail] = useState('');
  const emailFix = useMemo(() => suggestEmail(email), [email]);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure>(null);
  const [joined, setJoined] = useState<WaitlistJoin | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [heardFrom, setHeardFrom] = useState('');
  const [heardDetail, setHeardDetail] = useState('');
  const stageRef = useRef<HTMLElement>(null);
  const countRef = useRef<HTMLDivElement>(null);
  const [orbSpot, setOrbSpot] = useState<string | null>(null);

  useEffect(() => {
    // /join?u=<name> (from a wrap page with no wrap yet): start with that username filled in.
    const u = new URLSearchParams(window.location.search).get('u');
    if (u) setDraft(u.trim().replace(/^@/, '').slice(0, 40));
  }, []);

  useEffect(() => {
    // Once, after the visitor's language is known (it is part of the event).
    if (!ready || viewTracked.current) return;
    viewTracked.current = true;
    trackEvent('waitlist_viewed', { locale, ...attributionEventProps(currentAttribution()) });
  }, [locale, ready]);

  // The violet sphere flies to wherever the film count landed in the layout.
  useLayoutEffect(() => {
    const target = countRef.current;
    const stage = stageRef.current;
    if (step !== 'email' || !target || !stage) {
      setOrbSpot(null);
      return;
    }
    const place = () => {
      const to = target.getBoundingClientRect();
      const from = stage.getBoundingClientRect();
      setOrbSpot(`translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / 560})`);
    };
    place();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(place);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [step, teaser]);

  // A new step starts at its top, not where the last button was.
  useEffect(() => {
    if (step !== 'username' && window.scrollY > 0) window.scrollTo?.({ top: 0 });
  }, [step]);

  function drift(event: React.PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'mouse') return;
    event.currentTarget.style.setProperty('--mx', (event.clientX / window.innerWidth - 0.5).toFixed(3));
    event.currentTarget.style.setProperty('--my', (event.clientY / window.innerHeight - 0.5).toFixed(3));
  }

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

  const teaserCount = teaser?.film_count ? teaser.film_count : null;
  const teaserLine = teaser
    ? t(teaser.film_count === null ? 'join.teaser.later' : 'join.teaser.none')
    : t('join.teaser.unknown');

  const typedName = cleanUsername(draft);
  const ticketName = USERNAME_RE.test(typedName) ? typedName : t('join.ticket.you');
  // Keeps the lime year on its own line without splitting the heading's text for screen readers.
  const [titleName, titleRest] = t('join.title').split(' 2026');

  const alert = failure && (
    <p id="join-error" role="alert" className="mwj-alert">
      {failure.message}
    </p>
  );

  return (
    <main ref={stageRef} lang={locale} data-step={step} onPointerMove={drift} className="mwj mwj-stage">
      <div aria-hidden="true" className="mwj-orb mwj-orb-a"><i className="mwj-sunset" /></div>
      <div aria-hidden="true" className="mwj-orb mwj-orb-b" style={orbSpot ? { transform: orbSpot, translate: 'none' } : undefined}>
        <i className="mwj-neon" style={orbSpot ? { animation: 'none' } : undefined} />
      </div>
      <div aria-hidden="true" className="mwj-orb mwj-orb-c"><i className="mwj-ember" /></div>

      {step === 'username' && (
        <div className="mwj-grid" data-cols="2">
          <div className="flex flex-col gap-7">
            <h1 lang="en" className="mwj-display mwj-tilt mwj-h1 mwj-in">
              {titleName.split(' ').map((word) => <span key={word}>{word} </span>)}
              <span className="mwj-year mwj-lime">2026{titleRest}</span>
            </h1>
            <DropCountdown className="mt-2" />
            <p className="mwj-lede mwj-in" style={{ '--i': 1 } as React.CSSProperties}>{t('join.subtitle')}</p>
            <form onSubmit={checkUsername} className="mwj-in flex max-w-[30rem] flex-col gap-3" style={{ '--i': 2 } as React.CSSProperties} noValidate>
              <label htmlFor="join-username" className="mwj-label">{t('join.username.label')}</label>
              <div className="relative">
                <span aria-hidden="true" className="pointer-events-none absolute left-6 top-1/2 -translate-y-1/2 text-lg font-extrabold">@</span>
                <input
                  id="join-username"
                  name="username"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={draft}
                  onChange={(event) => { setDraft(event.target.value); setFailure(null); }}
                  placeholder="semihmutsuz"
                  aria-invalid={failure ? true : undefined}
                  aria-describedby={failure ? 'join-error join-hint' : 'join-hint'}
                  className="mwj-field"
                  style={{ paddingLeft: 48 }}
                />
              </div>
              {alert}
              <button type="submit" disabled={busy} className="mwj-button">
                {busy ? t('join.username.checking') : t('join.username.submit')}
              </button>
              <p id="join-hint" className="text-[15px] font-medium leading-6">{t('join.username.hint')}</p>
            </form>
          </div>
          <Ticket>
            <div aria-hidden="true">
              <div className="mwj-ticket-top">
                <p className="font-bold">{t('join.done.ticket')}</p>
                <FitUsername username={ticketName} max={64} />
              </div>
              <div className="mwj-ticket-foot">
                <span>{t('join.tagline')}</span>
                <span className="mwj-display mwj-ticket-n" style={{ fontSize: 24 }}>01.01.2027</span>
              </div>
            </div>
          </Ticket>
        </div>
      )}

      {step === 'email' && (
        <div className="mwj-grid" data-cols="2">
          <section role="status" className="grid min-[900px]:order-2">
            {teaserCount !== null ? (
              <div ref={countRef} className="mwj-count">
                <p className="mwj-display mwj-lime mwj-count-n mwj-slam">
                  {teaserCount}
                </p>
                <p className="mwj-display mwj-count-l">
                  {t(teaserCount === 1 ? 'join.teaser.labelOne' : 'join.teaser.label')}
                </p>
              </div>
            ) : (
              <p className="max-w-md justify-self-center text-2xl font-extrabold leading-snug">{teaserLine}</p>
            )}
          </section>

          <form onSubmit={join} className="mwj-in flex w-full max-w-[30rem] flex-col gap-5 justify-self-center" noValidate>
            <h1 className="sr-only">{t('join.title')}</h1>
            <div>
              <FitUsername username={username} max={54} className="mwj-lime" />
              <button
                type="button"
                onClick={() => { setStep('username'); setFailure(null); }}
                className="mwj-link mt-1 min-h-11 text-[15px]"
              >
                {t('join.email.back')}
              </button>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="join-email" className="mwj-label">{t('join.email.label')}</label>
              <input
                id="join-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => { setEmail(event.target.value); setFailure(null); }}
                aria-invalid={failure?.code === 'invalid_email' ? true : undefined}
                aria-describedby={failure ? 'join-error' : undefined}
                className="mwj-field"
              />
              {emailFix && (
                <button
                  type="button"
                  onClick={() => {
                    setEmail(emailFix);
                    trackEvent('waitlist_email_fixed', { locale });
                  }}
                  className="mwj-link self-start text-left text-[15px]"
                >
                  {t('join.email.typo', { email: emailFix })}
                </button>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="join-heard" className="mwj-label">
                {t('join.heard.label')}{' '}
                <span className="font-medium">({t('join.heard.optional')})</span>
              </label>
              <select
                id="join-heard"
                name="heard_from"
                value={heardFrom}
                onChange={(event) => setHeardFrom(event.target.value)}
                className="mwj-field"
              >
                <option value="">{t('join.heard.optional')}</option>
                {HEARD_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{t(option.label)}</option>
                ))}
              </select>
              {heardFrom === 'other' && (
                <>
                  <label htmlFor="join-heard-detail" className="mwj-label mt-2">{t('join.heard.detail')}</label>
                  <input
                    id="join-heard-detail"
                    name="heard_from_detail"
                    value={heardDetail}
                    maxLength={80}
                    autoComplete="off"
                    onChange={(event) => setHeardDetail(event.target.value)}
                    placeholder={t('join.heard.detailPlaceholder')}
                    className="mwj-field"
                  />
                </>
              )}
            </div>

            <label className="flex items-start gap-4 text-[15px] font-medium leading-6">
              <input
                type="checkbox"
                name="consent"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mwj-check mt-0.5"
              />
              <span>
                {t('join.consent')}{' '}
                <a href="/privacy" target="_blank" rel="noopener noreferrer" className="mwj-link">
                  {t('join.privacyLink')}
                </a>
              </span>
            </label>

            {alert}
            <button type="submit" disabled={busy} className="mwj-button">
              {busy ? t('join.email.saving') : t('join.email.submit')}
            </button>
          </form>
        </div>
      )}

      {step === 'done' && joined && (
        <section role="status" className="mx-auto flex w-full max-w-[30rem] flex-col items-center gap-9">
          <Ticket>
            <div className="mwj-ticket-top">
              <p className="font-bold">{t('join.done.ticket')}</p>
              <h2>
                <span className="mwj-display block text-[clamp(30px,9vw,44px)]">
                  {joined.already_joined ? t('join.done.alreadyIn') : t('join.done.in')}
                </span>{' '}
                <span className="mt-2 block"><FitUsername username={joined.username} max={64} /></span>
              </h2>
            </div>
            <div className="mwj-ticket-foot">
              <span>{t('join.done.seat')}</span>
              {joined.position ? (
                <span className="mwj-display mwj-ticket-n mwj-slam">
                  {t('join.done.position', { position: joined.position })}
                </span>
              ) : null}
            </div>
          </Ticket>
          <div className="mwj-in w-full text-center" style={{ '--i': 5 } as React.CSSProperties}>
            <p className="text-balance text-2xl font-extrabold leading-snug">{t('join.done.body')}</p>
            <DropCountdown className="mwj-clock-center mx-auto mt-6" />
          </div>
          <button
            type="button"
            onClick={() => { setInviteOpen(true); trackEvent('invite_opened', { surface: 'waitlist' }); }}
            className="mwj-button"
          >
            {t('join.share.button')}
          </button>
          <nav aria-labelledby="join-follow" className="w-full">
            <h3 id="join-follow" className="mwj-label text-center">{t('join.follow.title')}</h3>
            <ul className="mwj-follow">
              {FOLLOW_LINKS.map((link) => (
                <li key={link.id}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackEvent('follow_clicked', { account: link.id, surface: 'waitlist' })}
                  >
                    <span>{link.network}</span>
                    <strong>{link.handle}</strong>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} />
        </section>
      )}
    </main>
  );
}
