'use client';

import { useEffect, useState } from 'react';

import type { Locale } from '@/i18n/locales';
import { useI18n } from '@/i18n/I18nProvider';
import { fetchYearTeaser, joinWaitlist, type WaitlistJoin, type YearTeaser } from '@/lib/api';

const USERNAME_RE = /^[a-z0-9_]{1,30}$/;
const SOURCE_RE = /^[a-z0-9_-]{1,20}$/;

type Step = 'username' | 'email' | 'done';
type Failure = { code: string; message: string } | null;

function cleanUsername(value: string): string {
  return value.trim().replace(/^@/, '').toLowerCase();
}

function readSource(): string | null {
  if (typeof window === 'undefined') return null;
  const from = (new URLSearchParams(window.location.search).get('from') || '').toLowerCase();
  return SOURCE_RE.test(from) ? from : null;
}

export default function WaitlistSignup({ locale }: { locale: Locale }) {
  const { t } = useI18n();
  const [step, setStep] = useState<Step>('username');
  const [draft, setDraft] = useState('');
  const [username, setUsername] = useState('');
  const [teaser, setTeaser] = useState<YearTeaser | null>(null);
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure>(null);
  const [joined, setJoined] = useState<WaitlistJoin | null>(null);
  const [copied, setCopied] = useState(false);
  const [source, setSource] = useState<string | null>(null);

  useEffect(() => setSource(readSource()), []);

  async function checkUsername(event: React.FormEvent) {
    event.preventDefault();
    const next = cleanUsername(draft);
    if (!USERNAME_RE.test(next)) {
      setFailure({ code: 'invalid_username', message: t('join.error.invalidUsername') });
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      setTeaser(await fetchYearTeaser(next));
      setUsername(next);
      setStep('email');
    } catch (error) {
      const code = (error as { code?: string }).code || 'request_failed';
      if (code === 'user_not_found') {
        setFailure({ code, message: t('join.error.notFound', { username: next }) });
      } else if (code === 'rate_limited') {
        setFailure({ code, message: t('join.error.rateLimited') });
      } else {
        // The feed could not be read right now. A real person can still join.
        setTeaser(null);
        setUsername(next);
        setStep('email');
      }
    } finally {
      setBusy(false);
    }
  }

  async function join(event: React.FormEvent) {
    event.preventDefault();
    if (!consent) {
      setFailure({ code: 'consent_required', message: t('join.error.consent') });
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      setJoined(await joinWaitlist({ username, email: email.trim(), consent, source, locale }));
      setStep('done');
    } catch (error) {
      const code = (error as { code?: string }).code || 'request_failed';
      const messages: Record<string, string> = {
        invalid_email: t('join.error.email'),
        consent_required: t('join.error.consent'),
        user_not_found: t('join.error.notFound', { username }),
        rate_limited: t('join.error.rateLimited'),
      };
      setFailure({ code, message: messages[code] || t('join.error.unavailable') });
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    const url = `${window.location.origin}/${locale}/join?from=share`;
    const text = t('join.share.text');
    try {
      if (navigator.share) {
        await navigator.share({ text, url });
        return;
      }
    } catch {
      /* dismissed share sheet */
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const teaserLine = teaser
    ? teaser.film_count === 0
      ? t('join.teaser.none')
      : teaser.film_count === 1 && !teaser.capped
        ? t('join.teaser.one')
        : t(teaser.capped ? 'join.teaser.capped' : 'join.teaser.count', { count: teaser.film_count })
    : t('join.teaser.unknown');

  return (
    <main className="min-h-screen bg-[#14181c] px-4 py-10 text-white sm:px-6 sm:py-16">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-8">
        <header>
          <p className="text-sm font-semibold text-[#00e054]">{t('join.kicker')}</p>
          <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">{t('join.title')}</h1>
          <p className="mt-4 text-base leading-7 text-white/75">{t('join.subtitle')}</p>
        </header>

        {step === 'username' && (
          <form onSubmit={checkUsername} className="flex flex-col gap-3" noValidate>
            <label htmlFor="join-username" className="text-sm font-semibold">{t('join.username.label')}</label>
            <div className="flex flex-col gap-3 sm:flex-row">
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
                className="min-h-12 flex-1 border border-[#456] bg-[#1b2228] px-3 text-base"
              />
              <button type="submit" disabled={busy} className="min-h-12 bg-[#00e054] px-5 font-bold text-[#14181c] disabled:opacity-60">
                {busy ? t('join.username.checking') : t('join.username.submit')}
              </button>
            </div>
            <p className="text-sm text-white/55">{t('join.username.hint')}</p>
          </form>
        )}

        {step === 'email' && (
          <form onSubmit={join} className="flex flex-col gap-5" noValidate>
            <section role="status" className="border border-white/10 bg-[#1b2228] p-5">
              <p className="text-sm text-white/60">@{username}</p>
              <p className="mt-1 text-2xl font-semibold leading-snug">{teaserLine}</p>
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
                className="min-h-12 border border-[#456] bg-[#1b2228] px-3 text-base"
              />
            </div>

            <label className="flex items-start gap-3 text-sm leading-6 text-white/80">
              <input
                type="checkbox"
                name="consent"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-1 h-5 w-5 shrink-0 accent-[#00e054]"
              />
              <span>
                {t('join.consent')}{' '}
                <a
                  href={`/${locale}/privacy`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#00e054] underline underline-offset-4"
                >
                  {t('join.privacyLink')}
                </a>
              </span>
            </label>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button type="submit" disabled={busy} className="min-h-12 bg-[#00e054] px-5 font-bold text-[#14181c] disabled:opacity-60">
                {busy ? t('join.email.saving') : t('join.email.submit')}
              </button>
              <button
                type="button"
                onClick={() => { setStep('username'); setFailure(null); }}
                className="min-h-12 border border-white/20 px-5 text-sm font-semibold"
              >
                {t('join.email.back')}
              </button>
            </div>
          </form>
        )}

        {step === 'done' && joined && (
          <section role="status" className="flex flex-col gap-5 border border-[#00e054]/40 bg-[#1b2228] p-6">
            <h2 className="text-3xl font-semibold leading-tight">
              {joined.already_joined
                ? t('join.done.already')
                : joined.position
                  ? t('join.done.position', { position: joined.position })
                  : t('join.done.onList')}
            </h2>
            <p className="text-base leading-7 text-white/75">{t('join.done.body', { username: joined.username })}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={() => void share()} className="min-h-12 bg-[#00e054] px-5 font-bold text-[#14181c]">
                {copied ? t('join.share.copied') : t('join.share.button')}
              </button>
            </div>
          </section>
        )}

        {failure && (
          <p id="join-error" role="alert" className="border border-[#ff8000]/60 bg-[#1b2228] p-4 text-sm leading-6 text-white/90">
            {failure.message}
          </p>
        )}
      </div>
    </main>
  );
}
