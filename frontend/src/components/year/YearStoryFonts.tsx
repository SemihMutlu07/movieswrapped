import localFont from 'next/font/local'
import type { ReactNode } from 'react'

// Checked-in latin + latin-ext files. Matches lab/layout.tsx so year-story
// builds never depend on Google Fonts at build time.
const archivo = localFont({
  src: '../../app/fonts/Archivo-latin.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  adjustFontFallback: 'Arial',
  variable: '--slab-sans',
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }],
})

const plex = localFont({
  src: [
    { path: '../../app/fonts/IBMPlexMono-latin-500.woff2', weight: '500', style: 'normal' },
    { path: '../../app/fonts/IBMPlexMono-latin-600.woff2', weight: '600', style: 'normal' },
  ],
  display: 'swap',
  adjustFontFallback: 'Arial',
  variable: '--slab-mono',
})

export function YearStoryFonts({ children }: { children: ReactNode }) {
  return <div className={`${archivo.variable} ${plex.variable} slab-font`}>{children}</div>
}
