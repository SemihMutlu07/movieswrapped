import Link from 'next/link';

import {
  HREFLANG,
  LANDING_LOCALES,
  LANDING_PATHS,
  getLanding,
  type LandingLocale,
} from '@/lib/landings';

const DISPLAY = { fontFamily: 'var(--font-anton), Impact, "Arial Narrow Bold", sans-serif' };

function FilmStrip() {
  return (
    <div aria-hidden="true" className="flex justify-between bg-[#050607] px-2 py-[7px]">
      {Array.from({ length: 15 }, (_, i) => (
        <span key={i} className="h-[11px] w-[18px] rounded-[2px] bg-[#e9e2d0]" />
      ))}
    </div>
  );
}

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
      className={
        showPoster
          ? 'bg-[#14181c] px-4 pb-16 pt-16 text-white sm:px-6'
          : 'border-t border-white/10 bg-[#14181c] px-4 pb-16 pt-10 text-white sm:px-6'
      }
    >
      <nav
        aria-label={copy.languagesLabel}
        className="fixed inset-x-0 top-0 z-[90] flex justify-end gap-1 overflow-x-auto border-b border-[#303840] bg-[#14181c]/95 px-3 py-2"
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
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${
                current ? 'bg-[#00e054] text-[#14181c]' : 'text-[#9ab] hover:text-white'
              }`}
            >
              {itemCopy.shortLabel}
            </Link>
          );
        })}
      </nav>

      <article className="mx-auto flex w-full max-w-xl flex-col gap-8">
        {showPoster ? (
          <header className="overflow-hidden rounded-lg">
            <FilmStrip />
            <div className="bg-[linear-gradient(135deg,#ff8000_0%,#ff5a1f_100%)] px-6 pb-8 pt-7 sm:px-8">
              <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#14181c]">{copy.kicker}</p>
              <h1 style={DISPLAY} className="mt-3 text-5xl uppercase leading-[0.98] text-[#14181c] sm:text-6xl">
                {copy.h1}
              </h1>
              <p className="mt-3 text-lg font-semibold text-[#14181c]/80">{copy.tagline}</p>
            </div>
            <FilmStrip />
          </header>
        ) : null}

        <p className="text-lg leading-relaxed text-white/80">{copy.lede}</p>

        {showPoster ? (
          <div className="flex flex-col gap-3">
            <Link
              href={copy.ctaHref}
              style={DISPLAY}
              className="flex min-h-14 items-center justify-center rounded-md bg-[#00c030] px-6 text-center text-2xl uppercase tracking-wide text-white hover:bg-[#00d636]"
            >
              {copy.cta}
            </Link>
            {copy.formNote ? <p className="text-sm leading-6 text-[#99aabb]">{copy.formNote}</p> : null}
          </div>
        ) : null}

        {copy.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-2xl font-bold text-white">{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-3 leading-relaxed text-white/75">
                {paragraph}
              </p>
            ))}
          </section>
        ))}

        <section>
          <h2 className="text-2xl font-bold text-white">{copy.faqLabel}</h2>
          <div className="mt-4 space-y-3">
            {copy.faqs.map((faq) => (
              <details key={faq.question} open className="rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3">
                <summary className="cursor-pointer font-semibold text-white">{faq.question}</summary>
                <p className="mt-2 leading-relaxed text-white/75">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-xl font-bold text-white">{copy.guidesLabel}</h2>
          <ul className="mt-3 space-y-2">
            {copy.guideLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-orange-400 hover:text-orange-300">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <footer className="border-t border-white/10 pt-6 text-sm leading-relaxed text-white/45">
          <p>{copy.disclaimer}</p>
          <p className="mt-3">
            <Link href="/privacy" className="font-semibold text-[#40bcf4] underline underline-offset-4">
              {copy.privacyLabel}
            </Link>
          </p>
        </footer>
      </article>
    </div>
  );
}
