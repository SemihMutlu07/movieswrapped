import type { Metadata, Viewport } from 'next'

export { default } from '@/app/LegacyRootLayout'

// Test page, not part of the product. Delete it before the drop: see docs/movie-types.md.
export const metadata: Metadata = {
  title: 'Movie types test · Movies Wrapped',
  description: 'Test page for the movie type card. Not for indexing.',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#14181c',
}
