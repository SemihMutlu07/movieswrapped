'use client';

import LoadingScreen from '@/components/landing/LoadingScreen';
import WrappedLanding from '@/components/landing/WrappedLanding';
import { useLandingAnalysis } from '@/components/landing/useLandingAnalysis';

export default function LetterboxdLanding({
  showUsernameScrape = true,
}: {
  showUsernameScrape?: boolean;
} = {}) {
  const flow = useLandingAnalysis({ showUsernameScrape, allowPhoneUpload: true });

  if (flow.isUploading) {
    return <LoadingScreen onCancel={flow.handleCancel} typicalSeconds={45} />;
  }

  return <WrappedLanding view={flow.view} />;
}
