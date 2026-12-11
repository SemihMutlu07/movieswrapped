import LandingExplainer from '@/components/seo/LandingExplainer';
import WaitlistSignup from '@/components/year/WaitlistSignup';

export default function JoinPage() {
  return (
    <>
      <WaitlistSignup />
      <LandingExplainer locale="en" showPoster={false} />
    </>
  );
}
