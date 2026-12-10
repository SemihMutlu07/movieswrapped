import type { Metadata, Viewport } from 'next'
import { Archivo, IBM_Plex_Mono } from 'next/font/google'
import type { ReactNode } from 'react'

import RootDocument from '@/app/RootDocument'

import '@/components/story-lab/story-lab.css'

const archivo = Archivo({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  axes: ['wdth'],
  variable: '--slab-sans',
})

const plex = IBM_Plex_Mono({
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600'],
  display: 'swap',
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
