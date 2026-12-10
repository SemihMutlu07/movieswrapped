import type { Locale } from '@/i18n/locales';

export const SITE_URL = 'https://movieswrapped.com';
export const DEFAULT_HREF = '/';
export const OG_SHARE_IMAGE = '/assets/og-share-logo-dark.png';
export const OG_LANDING_IMAGE = '/assets/og-image-1200x630.png';

export const seoByLocale: Record<
  Locale,
  { title: string; description: string; ogAlt: string }
> = {
  en: {
    title: 'Movies Wrapped — Letterboxd Wrapped 2026',
    description:
      'Free Letterboxd Wrapped 2026 and year-in-review. Letterboxd stats from a public diary or a ZIP — no password. Not affiliated with Letterboxd.',
    ogAlt: 'Movies Wrapped — Letterboxd Wrapped 2026',
  },
  tr: {
    title: 'Movies Wrapped — Letterboxd Wrapped 2026',
    description:
      'Ücretsiz Letterboxd Wrapped 2026 ve Letterboxd Wrapped Türkçe. Letterboxd istatistikleri, herkese açık günlük veya ZIP — şifre yok. Letterboxd ile bağlantılı değildir.',
    ogAlt: 'Movies Wrapped — Letterboxd Wrapped Türkçe 2026',
  },
};
