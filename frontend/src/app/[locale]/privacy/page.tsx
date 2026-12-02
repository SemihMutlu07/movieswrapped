import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { createTranslator } from '@/i18n/createTranslator';
import { isLocale } from '@/i18n/locales';

type Params = { params: Promise<{ locale: string }> };

// Same address the feedback form already lists.
const CONTACT_EMAIL = 'semihmutlu220@gmail.com';

const SECTIONS = ['collect', 'why', 'who', 'keep', 'rights'] as const;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: createTranslator(locale).t('privacy.title') };
}

export default async function PrivacyPage({ params }: Params) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { t } = createTranslator(locale);
  // The address sits mid-sentence in both languages, so split the line around it.
  const [before, after = ''] = t('privacy.contact', { email: '\u0000' }).split('\u0000');

  return (
    <main className="min-h-screen bg-[#14181c] px-4 py-10 text-white sm:px-6 sm:py-16">
      <article className="mx-auto flex w-full max-w-xl flex-col gap-8">
        <header>
          <p className="text-sm font-semibold text-[#00e054]">{t('join.kicker')}</p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{t('privacy.title')}</h1>
          <p className="mt-4 text-base leading-7 text-white/75">{t('privacy.intro')}</p>
        </header>
        {SECTIONS.map((key) => (
          <section key={key}>
            <h2 className="text-lg font-semibold">{t(`privacy.${key}.title`)}</h2>
            <p className="mt-2 text-base leading-7 text-white/80">{t(`privacy.${key}.body`)}</p>
          </section>
        ))}
        <p className="text-base leading-7 text-white/80">
          {before}
          <a href={`mailto:${CONTACT_EMAIL}`} className="whitespace-nowrap font-semibold text-[#00e054] underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>
          {after}
        </p>
        <p className="text-sm text-white/50">{t('privacy.updated')}</p>
        <Link href={`/${locale}/join`} className="w-fit text-sm font-semibold text-[#00e054] underline underline-offset-4">
          {t('privacy.back')}
        </Link>
      </article>
    </main>
  );
}
