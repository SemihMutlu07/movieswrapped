'use client';

import { useId } from 'react';

import { useI18n } from '@/i18n/I18nProvider';
import { trackEvent } from '@/lib/analytics';
import { LANDING_PATHS } from '@/lib/landings';
import { useAfterDrop } from '@/components/year/DropCountdown';

const COPY = {
  en: {
    title: 'Get your 2026 wrap',
    before: 'Free and fan-made. Type your Letterboxd username and we email it to you on December 31.',
    after: 'Free and fan-made. Type your Letterboxd username and we email it to you within a few days.',
    label: 'Letterboxd username',
    button: 'Get my wrap',
  },
  tr: {
    title: '2026 özetini al',
    before: "Ücretsiz ve hayran yapımı. Letterboxd kullanıcı adını yaz, 31 Aralık'ta e-postana gönderelim.",
    after: 'Ücretsiz ve hayran yapımı. Letterboxd kullanıcı adını yaz, birkaç gün içinde e-postana gönderelim.',
    label: 'Letterboxd kullanıcı adı',
    button: 'Özetimi al',
  },
} as const;

/** Sends a reader from a guide to the signup page with the username already filled in. Works without JavaScript. */
export default function GuideSignup({ slug, place }: { slug: string; place: 'top' | 'end' }) {
  const { locale } = useI18n();
  const afterDrop = useAfterDrop();
  const id = useId();
  const copy = COPY[locale];
  return (
    <form
      action={LANDING_PATHS[locale]}
      method="get"
      aria-labelledby={`${id}-title`}
      className="mwj-cta"
      onSubmit={() => trackEvent('guide_signup_clicked', { guide: slug, place, locale })}
    >
      <h2 id={`${id}-title`} className="mwj-display text-[clamp(26px,6vw,34px)]">{copy.title}</h2>
      <p className="mt-2 max-w-[34em] leading-relaxed">{afterDrop ? copy.after : copy.before}</p>
      <input type="hidden" name="from" value="guide" />
      <div className="mwj-cta-row">
        <label htmlFor={`${id}-u`} className="sr-only">{copy.label}</label>
        <div className="relative min-w-0 flex-1">
          <span aria-hidden="true" className="pointer-events-none absolute left-6 top-1/2 -translate-y-1/2 text-lg font-extrabold">@</span>
          <input
            id={`${id}-u`}
            name="u"
            required
            maxLength={40}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={copy.label}
            className="mwj-field"
            style={{ paddingLeft: 48 }}
          />
        </div>
        <button type="submit" className="mwj-button">{copy.button}</button>
      </div>
    </form>
  );
}
