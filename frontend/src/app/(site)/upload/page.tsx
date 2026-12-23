import type { Metadata } from 'next';

import LetterboxdLanding from '@/components/LetterboxdLanding';

// The ZIP / username analyzer. During the December waitlist "/" redirects to
// /join (see netlify.toml), so this is where the analyzer stays reachable.
const TITLE = 'Upload your Letterboxd export: your whole history, wrapped';
const DESCRIPTION =
  'Export your data from Letterboxd, drop the ZIP here, and see your films, ratings, directors, actors and cinema scale. Free and fan-made.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/upload' },
};

export default function UploadPage() {
  // No username box here: before the drop it only led to the waitlist, and the
  // "we couldn't make your wrap" email sends people here to upload a ZIP.
  return <LetterboxdLanding showUsernameScrape={false} />;
}
