import type { Locale } from '@/i18n/locales';

export type DesktopRequiredSurface = 'landing' | 'story' | 'results';

/**
 * Phone → desktop handoff. Story/results URLs are useless on another device
 * (stats live in sessionStorage), so those surfaces copy the home page, with
 * the visitor's language so the other device opens in it.
 */
export function desktopHandoffUrl(input: {
  surface: DesktopRequiredSurface;
  href: string;
  origin: string;
  locale: Locale;
}): string {
  if (input.surface === 'landing') return input.href;
  return `${input.origin}/?lang=${input.locale}`;
}
