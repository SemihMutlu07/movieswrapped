'use client';

import Link from 'next/link';
import { ChevronDown } from 'lucide-react';

import { FAQ_ITEMS } from '@/i18n/faq';
import { useI18n } from '@/i18n/I18nProvider';

const STEPS = [
  ['landing.howItWorks.enter.title', 'landing.howItWorks.enter.description'],
  ['landing.howItWorks.analyze.title', 'landing.howItWorks.analyze.description'],
  ['landing.howItWorks.wrapped.title', 'landing.howItWorks.wrapped.description'],
] as const;

/**
 * Crawlable product facts. Static HTML is whatever language the page pinned
 * (Turkish on the tool and the waitlist, English or Turkish on the guides).
 * The guides are the language-specific URLs; this block links both ways.
 */
export default function PublicFacts({
  showFaq = false,
  showJoinLink = true,
}: {
  showFaq?: boolean;
  showJoinLink?: boolean;
}) {
  const { t } = useI18n();

  return (
    <div className="space-y-10">
      <section>
        <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#678]">{t('landing.about.heading')}</h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#9ab]">{t('landing.about.body')}</p>
      </section>
      <section>
        <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#678]">{t('landing.howItWorks.label')}</h2>
        <ol className="mt-4 max-w-2xl list-decimal space-y-3 pl-5 text-sm leading-relaxed text-[#9ab]">
          {STEPS.map(([title, body]) => (
            <li key={title}>
              <span className="font-medium text-white">{t(title)}. </span>
              {t(body)}
            </li>
          ))}
        </ol>
      </section>
      {showFaq ? (
        <section aria-label={t('landing.faq.label')}>
          <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#678]">{t('landing.faq.label')}</h2>
          <div className="mt-4 divide-y divide-[#303840] border-y border-[#303840]">
            {FAQ_ITEMS.map(({ q, a }) => (
              <details key={q} open className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-medium text-white [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 text-pretty">{t(q)}</span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#678] transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9ab]">{t(a)}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}
      <nav aria-label={t('landing.about.heading')} className="flex max-w-2xl flex-col gap-2 text-sm">
        {showJoinLink ? (
          <Link href="/join" className="font-semibold text-[#40bcf4] underline-offset-4 hover:underline">
            {t('landing.link.join')}
          </Link>
        ) : null}
        <Link href="/upload" className="font-semibold text-[#40bcf4] underline-offset-4 hover:underline">
          {t('landing.link.upload')}
        </Link>
        <Link href="/letterboxd-wrapped" className="font-semibold text-[#40bcf4] underline-offset-4 hover:underline">
          {t('landing.link.guideEn')}
        </Link>
        <Link href="/letterboxd-wrapped-nedir" className="font-semibold text-[#40bcf4] underline-offset-4 hover:underline">
          {t('landing.link.guideTr')}
        </Link>
      </nav>
    </div>
  );
}
