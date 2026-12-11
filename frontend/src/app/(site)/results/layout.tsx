import type { Metadata } from 'next';

// Personal analysis results — user-specific data. Must never be indexed.
export const metadata: Metadata = {
  robots: { index: false, follow: true },
  alternates: { canonical: '/results' },
};

export default function ResultsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
