'use client';

import { usePathname } from 'next/navigation';

import { isStoryPath } from '@/components/story/storyChrome';
import { useI18n } from '@/i18n/I18nProvider';
import { saveLocaleChoice, type Locale } from '@/i18n/locales';
import { GUIDE_PATHS, guideForPath } from '@/lib/guides';

function isResultsPath(pathname: string): boolean {
  return /(?:^|\/)results(?:\/|$)/.test(pathname);
}

export function LanguageSwitchControl({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname() || '/';
  const { locale, setLocale, t } = useI18n();

  const selectLocale = (nextLocale: Locale) => {
    if (nextLocale === locale) return;
    // The three guides have a page per language: go to the other one.
    const guide = guideForPath(pathname);
    if (guide) {
      saveLocaleChoice(nextLocale);
      window.location.assign(`${GUIDE_PATHS[guide.slug][nextLocale]}${window.location.hash}`);
      return;
    }
    // Everywhere else: same URL, new language. No reload, so form input and scroll survive.
    setLocale(nextLocale);
  };

  return (
    <div className={`flex items-center ${compact ? 'gap-0.5' : 'gap-1'}`}>
      <span className="sr-only">{t('language.label')}</span>
      {(['en', 'tr'] as const).map((item) => (
        <button
          key={item}
          type="button"
          onClick={() => selectLocale(item)}
          aria-pressed={locale === item}
          aria-label={item === 'en' ? t('language.english') : t('language.turkish')}
          className={`shrink-0 whitespace-nowrap rounded-full font-bold transition active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
            compact
              ? 'min-h-7 min-w-9 px-2.5 text-[10px] tracking-[0.06em]'
              : 'min-h-9 min-w-11 px-3 text-xs'
          } ${
            locale === item
              ? 'bg-[#00e054] text-[#14181c]'
              : 'text-[#9ab] hover:text-white'
          }`}
        >
          {item.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

export function StoryLanguageSwitch() {
  return (
    <div
      data-testid="story-language-switch"
      className="flex shrink-0 items-center rounded-full border border-white/10 bg-black/55 p-0.5 shadow-md backdrop-blur-md"
    >
      <LanguageSwitchControl compact />
    </div>
  );
}

export default function LanguageSwitcher({
  variant = 'fixed',
}: {
  variant?: 'fixed' | 'inline';
}) {
  const pathname = usePathname() || '/';
  const livePath = typeof window !== 'undefined' ? window.location.pathname : pathname;
  const path = livePath.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';
  const isHome = path === '/';
  const isYear = path === '/year' || path.startsWith('/u/');
  if (variant === 'fixed' && (isHome || isStoryPath(path) || isResultsPath(path) || isYear)) {
    return null;
  }

  return (
    <div
      className={
        variant === 'fixed'
          ? 'fixed right-3 top-[var(--mw-top-chrome-offset)] z-[90] border border-[#303840] bg-[#14181c] p-1'
          : 'relative z-10 shrink-0 border border-[#303840] bg-[#14181c] p-1'
      }
    >
      <LanguageSwitchControl />
    </div>
  );
}
