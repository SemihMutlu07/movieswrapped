import { Archivo, IBM_Plex_Mono } from 'next/font/google'
import type { ReactNode } from 'react'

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

export function YearStoryFonts({ children }: { children: ReactNode }) {
  return <div className={`${archivo.variable} ${plex.variable} slab-font`}>{children}</div>
}
