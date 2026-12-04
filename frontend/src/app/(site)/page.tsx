import FaqJsonLd from '@/components/seo/FaqJsonLd';
import LetterboxdLanding from '@/components/LetterboxdLanding';

export default function HomePage() {
  return (
    <>
      <FaqJsonLd locale="en" />
      <LetterboxdLanding />
    </>
  );
}
