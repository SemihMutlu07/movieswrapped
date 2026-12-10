import { getFaqItems } from '@/i18n/faq';
import type { Locale } from '@/i18n/locales';
import { SITE_URL } from '@/lib/seo';

/** FAQ schema for one public page. Rendered only beside that page's visible FAQ. */
export default function FaqJsonLd({ locale, path = '/' }: { locale: Locale; path?: string }) {
  const pageUrl = path === '/' ? SITE_URL : `${SITE_URL}${path}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${pageUrl}#faq`,
    url: pageUrl,
    inLanguage: locale,
    mainEntity: getFaqItems(locale).map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
  );
}
