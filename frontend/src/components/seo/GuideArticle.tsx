'use client';

import Link from 'next/link';

import GuideSignup from '@/components/seo/GuideSignup';
import LinkedText from '@/components/seo/LinkedText';
import { useI18n } from '@/i18n/I18nProvider';
import { saveLocaleChoice } from '@/i18n/locales';
import { GUIDE_PATHS, GUIDE_SLUGS, getGuide, guideJsonLd, type GuideSlug } from '@/lib/guides';
import { HREFLANG, LANDING_LOCALES, LANDING_PATHS, getLanding } from '@/lib/landings';

import '@/components/year/join.css';

/** Guide pages pin their language (route group layout), so this is the page's language. */
export default function GuideArticle({ slug }: { slug: GuideSlug }) {
  const { locale } = useI18n();
  const guide = getGuide(locale, slug);
  const tr = locale === 'tr';
  const others = GUIDE_SLUGS.filter((item) => item !== slug);

  return (
    <div className="mwj min-h-screen overflow-x-clip px-5 pb-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(guideJsonLd(locale, slug)) }}
      />
      <header className="mwj-nav">
        <Link href={LANDING_PATHS[locale]} aria-label="MoviesWrapped" className="mwj-home">
          <svg aria-hidden="true" viewBox="0 0 30 30" width="38" height="38">
            <rect width="30" height="30" rx="8" fill="#dcfb4d" />
            <path d="M6 22V8l5.5 8L15 10l3.5 6L24 8v14" fill="none" stroke="#0a080d" strokeWidth="3.6" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
        </Link>
        <nav aria-label={tr ? 'Bu sayfanın dilleri' : 'This page in'}>
          {(['en', 'tr'] as const).map((item) => (
            <Link
              key={item}
              href={GUIDE_PATHS[slug][item]}
              hrefLang={item}
              lang={item}
              aria-label={item === 'en' ? 'English' : 'Türkçe'}
              aria-current={item === locale ? 'page' : undefined}
              onClick={() => saveLocaleChoice(item)}
            >
              {item.toUpperCase()}
            </Link>
          ))}
        </nav>
      </header>

      <article className="mx-auto w-full max-w-[44rem]">
        <div className="mwj-guide-hero">
          <i aria-hidden="true" className="mwj-sunset" />
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              <li><Link href={LANDING_PATHS[locale]} className="mwj-link">{tr ? 'Ana sayfa' : 'Home'}</Link></li>
              <li aria-hidden="true">/</li>
              <li>{guide.breadcrumb}</li>
            </ol>
          </nav>
          <h1 className="mwj-display mt-6 max-w-[12em] text-[clamp(38px,9.5vw,68px)] text-balance [overflow-wrap:anywhere]">{guide.h1}</h1>
          <p className="mwj-lede mt-6">{guide.lede}</p>
        </div>

        <GuideSignup slug={slug} place="top" />

        {guide.sections.map((section) => (
          <section key={section.heading} className="mt-12">
            <h2 className="text-2xl font-extrabold tracking-tight text-balance">{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-3 text-[17px] leading-relaxed text-[#e4dfec]">
                <LinkedText>{paragraph}</LinkedText>
              </p>
            ))}
          </section>
        ))}
        {guide.howTo ? (
          <section className="mt-12">
            <h2 className="text-2xl font-extrabold tracking-tight">{guide.howTo.name}</h2>
            <ol className="mwj-steps">
              {guide.howTo.steps.map((step) => (
                <li key={step.name}>
                  <strong className="block text-lg font-extrabold">{step.name}</strong>
                  <span className="mt-1 block leading-relaxed text-[#e4dfec]"><LinkedText>{step.text}</LinkedText></span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        <section className="mt-14">
          <h2 className="text-2xl font-extrabold tracking-tight">{tr ? 'Sıkça sorulan sorular' : 'Frequently asked questions'}</h2>
          <div className="mt-5 space-y-3">
            {guide.faqs.map((faq) => (
              <details key={faq.question} open className="mwj-faq">
                <summary className="cursor-pointer text-lg font-extrabold">{faq.question}</summary>
                <p className="mt-2 leading-relaxed text-[#e4dfec]"><LinkedText exact>{faq.answer}</LinkedText></p>
              </details>
            ))}
          </div>
        </section>

        <GuideSignup slug={slug} place="end" />

        <footer className="mt-14 grid gap-8 border-t border-white/20 pt-8 sm:grid-cols-2">
          <section>
            <h2 className="font-extrabold">{tr ? 'İlgili sayfalar' : 'Related pages'}</h2>
            <ul className="mt-2">
              {others.map((other) => (
                <li key={other}>
                  <Link href={GUIDE_PATHS[other][locale]} className="mwj-link inline-block py-2">{getGuide(locale, other).h1}</Link>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="font-extrabold">{tr ? 'Diller' : 'Languages'}</h2>
            <ul className="mt-2 flex flex-wrap gap-x-5">
              {LANDING_LOCALES.map((item) => (
                <li key={item}>
                  <Link href={LANDING_PATHS[item]} hrefLang={HREFLANG[item]} lang={HREFLANG[item]} className="mwj-link inline-block py-2">
                    {getLanding(item).languageName}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <p className="text-sm leading-relaxed text-[#a79fb5] sm:col-span-2">{guide.disclaimer}</p>
        </footer>
      </article>
    </div>
  );
}
