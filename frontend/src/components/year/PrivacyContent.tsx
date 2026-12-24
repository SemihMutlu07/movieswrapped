'use client';

import Link from 'next/link';

import { useI18n } from '@/i18n/I18nProvider';

import './join.css';

// Same address the feedback form already lists.
const CONTACT_EMAIL = 'semihmutlu220@gmail.com';

const SECTIONS = ['collect', 'why', 'who', 'keep', 'rights'] as const;

export default function PrivacyContent() {
  const { t } = useI18n();
  // The address sits mid-sentence in both languages, so split the line around it.
  const [before, after = ''] = t('privacy.contact', { email: '\u0000' }).split('\u0000');

  return (
    <main className="mwj min-h-screen px-5 pb-16 pt-20 sm:pt-24">
      <article className="mx-auto flex w-full max-w-xl flex-col gap-8">
        <header>
          <p className="text-sm font-bold">{t('join.kicker')}</p>
          <h1 className="mwj-display mt-4 text-[clamp(34px,8vw,54px)]">{t('privacy.title')}</h1>
          <p className="mt-4 text-base leading-7 text-[#e4dfec]">{t('privacy.intro')}</p>
        </header>
        {SECTIONS.map((key) => (
          <section key={key}>
            <h2 className="text-xl font-extrabold">{t(`privacy.${key}.title`)}</h2>
            <p className="mt-2 text-base leading-7 text-[#e4dfec]">{t(`privacy.${key}.body`)}</p>
          </section>
        ))}
        <p className="text-base leading-7 text-[#e4dfec]">
          {before}
          <a href={`mailto:${CONTACT_EMAIL}`} className="mwj-link whitespace-nowrap">
            {CONTACT_EMAIL}
          </a>
          {after}
        </p>
        <p className="text-sm text-[#a79fb5]">{t('privacy.updated')}</p>
        <Link href="/join" className="mwj-link w-fit py-2">
          {t('privacy.back')}
        </Link>
      </article>
    </main>
  );
}
