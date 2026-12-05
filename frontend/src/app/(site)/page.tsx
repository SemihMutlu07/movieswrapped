import FaqJsonLd from '@/components/seo/FaqJsonLd';
import { DEFAULT_LOCALE } from '@/i18n/locales';
import LetterboxdLanding from '@/components/LetterboxdLanding';

export default function HomePage() {
  return (
    <>
      <FaqJsonLd locale={DEFAULT_LOCALE} />
      <LetterboxdLanding />
    </>
  );
}
