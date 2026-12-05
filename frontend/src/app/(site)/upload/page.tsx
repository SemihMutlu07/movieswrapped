import type { Metadata } from 'next';

import LetterboxdLanding from '@/components/LetterboxdLanding';

// The ZIP / username analyzer. During the December waitlist "/" redirects to
// /join (see netlify.toml), so this is where the analyzer stays reachable.
export const metadata: Metadata = { alternates: { canonical: '/upload' } };

export default function UploadPage() {
  return <LetterboxdLanding />;
}
