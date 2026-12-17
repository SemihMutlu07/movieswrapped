import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import type { ReactNode } from 'react'

import RootDocument from '@/app/RootDocument'

import '@/components/story-lab/story-lab.css'

// Checked-in latin + latin-ext files. Archivo keeps the width axis so
// font-stretch on the cards still resolves.
const archivo = localFont({
  src: '../fonts/Archivo-latin.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  adjustFontFallback: 'Arial',
  variable: '--slab-sans',
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }],
})

const plex = localFont({
  src: [
    { path: '../fonts/IBMPlexMono-latin-500.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/IBMPlexMono-latin-600.woff2', weight: '600', style: 'normal' },
  ],
  display: 'swap',
  adjustFontFallback: 'Arial',
  variable: '--slab-mono',
})

export const metadata: Metadata = {
  title: 'Kart laboratuvarı · Movies Wrapped',
  description: 'Story card design lab. Not for indexing.',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#14110F',
}

export default function LabLayout({ children }: { children: ReactNode }) {
  return (
    <RootDocument locale="tr">
      <div className={`${archivo.variable} ${plex.variable} slab-font`}>{children}</div>
    </RootDocument>
  )
}
