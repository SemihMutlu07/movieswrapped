import Link from 'next/link';

import {
  HREFLANG,
  LANDING_LOCALES,
  LANDING_PATHS,
  getLanding,
  type LandingLocale,
} from '@/lib/landings';

export default function LandingExplainer({
  locale,
  showPoster,
}: {
  locale: LandingLocale;
  showPoster: boolean;
}) {
  const copy = getLanding(locale);
  const cjk =
    locale === 'zh-TW'
      ? { fontFamily: '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif' }
      : undefined;

  return (
    <div
      style={cjk}
      className={`mwj px-5 pb-24 ${showPoster ? 'overflow-clip pt-20' : 'pt-16'}`}
    >
      <nav
        aria-label={copy.languagesLabel}
        className="mwj-nav"
      >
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

      <article className="mx-auto flex w-full max-w-2xl flex-col gap-12">
        {showPoster ? (
          <header className="mwj-hero">
            <i aria-hidden="true" className="mwj-sunset" />
            <p className="font-bold">{copy.kicker}</p>
            <h1 className="mwj-display mwj-tilt mt-8 text-[clamp(40px,11vw,76px)]">{copy.h1}</h1>
            <p className="mwj-lime mt-8 text-2xl font-extrabold">{copy.tagline}</p>
          </header>
        ) : null}

        <p className="text-lg leading-relaxed font-medium">{copy.lede}</p>

        {showPoster ? (
          <div className="flex flex-col gap-3">
            <Link
              href={copy.ctaHref}
              className="mwj-button flex items-center justify-center text-center"
            >
              {copy.cta}
            </Link>
            {copy.formNote ? <p className="text-[15px] leading-6 text-[#cfc8da]">{copy.formNote}</p> : null}
          </div>
        ) : null}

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
          <h2 className="mwj-display mwj-h2">{copy.faqLabel}</h2>
          <div className="mt-4 space-y-3">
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

        <footer className="border-t border-white/20 pt-6 text-sm leading-relaxed text-[#a79fb5]">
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
