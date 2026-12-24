import Link from 'next/link';

import WrapPreview from '@/components/seo/WrapPreview';
import {
  HREFLANG,
  LANDING_LOCALES,
  LANDING_PATHS,
  getLanding,
  type LandingLocale,
} from '@/lib/landings';

export default function LandingExplainer({ locale }: { locale: LandingLocale }) {
  const copy = getLanding(locale);
  const cjk =
    locale === 'zh-TW'
      ? { fontFamily: '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif' }
      : undefined;

  return (
    <div
      style={cjk}
      className="mwj px-5 pb-12 pt-4"
    >
      <div className="mwj-nav">
        <Link href={LANDING_PATHS[locale]} aria-label="MoviesWrapped" className="mwj-home">
          <svg aria-hidden="true" viewBox="0 0 30 30" width="38" height="38">
            <rect width="30" height="30" rx="8" fill="#dcfb4d" />
            <path d="M6 22V8l5.5 8L15 10l3.5 6L24 8v14" fill="none" stroke="#0a080d" strokeWidth="3.6" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
        </Link>
        <nav aria-label={copy.languagesLabel}>
          {LANDING_LOCALES.map((item) => {
            const itemCopy = getLanding(item);
            const current = item === locale;
            return (
              <Link
                key={item}
                href={LANDING_PATHS[item]}
                hrefLang={HREFLANG[item]}
                lang={HREFLANG[item]}
                aria-current={current ? 'page' : undefined}
              >
                {itemCopy.shortLabel}
              </Link>
            );
          })}
        </nav>
      </div>

      <WrapPreview locale={locale} />

      <article className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        {/* Closed by default so the signup stays clean. The text stays in the HTML for search and the FAQ JSON-LD. */}
        <details>
          <summary className="cursor-pointer py-3 text-center font-bold">{copy.faqLabel}</summary>
          <div className="mt-8 flex flex-col gap-12">
            <p className="text-lg leading-relaxed font-medium">{copy.lede}</p>

            {copy.sections.map((section) => (
              <section key={section.heading}>
                <h2 className="mwj-display mwj-h2">{section.heading}</h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph} className="mt-3 leading-relaxed text-[#e4dfec]">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}

            <section>
              <div className="space-y-3">
                {copy.faqs.map((faq) => (
                  <details key={faq.question} open className="mwj-faq">
                    <summary className="cursor-pointer text-lg font-extrabold">{faq.question}</summary>
                    <p className="mt-2 leading-relaxed text-[#e4dfec]">{faq.answer}</p>
                  </details>
                ))}
              </div>
            </section>

            <section>
              <h2 className="mwj-display mwj-h2">{copy.guidesLabel}</h2>
              <ul className="mt-3 space-y-2">
                {copy.guideLinks.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="mwj-link">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </details>

        <footer className="border-t border-white/20 pt-6 text-center text-sm leading-relaxed text-[#a79fb5]">
          <p>{copy.disclaimer}</p>
          <p className="mt-3">
            <Link href="/privacy" className="font-semibold mwj-link">
              {copy.privacyLabel}
            </Link>
          </p>
        </footer>
      </article>
    </div>
  );
}
