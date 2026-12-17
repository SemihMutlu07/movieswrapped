import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const srcRoot = resolve(__dirname, '..')

function sourceFiles(dir: string): string[] {
  const found: string[] = []
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) {
      found.push(...sourceFiles(path))
      continue
    }
    if (/\.(tsx?|jsx?|css)$/.test(entry)) found.push(path)
  }
  return found
}

describe('self-hosted fonts', () => {
  it('does not download fonts from Google at build time', () => {
    const hits = sourceFiles(srcRoot).filter((path) =>
      /from\s+['"]next\/font\/google['"]/.test(readFileSync(path, 'utf8')),
    )
    expect(hits).toEqual([])
  })

  it('loads Anton, Manrope, and Syne from checked-in latin and latin-ext files', () => {
    const css = readFileSync(resolve(__dirname, 'globals.css'), 'utf8')
    expect(css).toContain('@font-face')
    expect(css).toContain('./fonts/Syne-latin.woff2')
    expect(css).toContain('./fonts/Syne-latin-ext.woff2')
    expect(css).toContain('./fonts/Manrope-latin.woff2')
    expect(css).toContain('./fonts/Manrope-latin-ext.woff2')
    expect(css).toContain('./fonts/Anton-latin.woff2')
    expect(css).toContain('./fonts/Anton-latin-ext.woff2')
    expect(css).toContain('font-display: swap')
    expect(css).toContain('--font-syne')
    expect(css).toContain('--font-manrope')
    expect(css).toContain('--font-anton')
  })

  it('loads Archivo and IBM Plex Mono the same way in the lab layout', () => {
    const src = readFileSync(resolve(__dirname, 'lab/layout.tsx'), 'utf8')
    expect(src).toContain("from 'next/font/local'")
    expect(src).toContain('../fonts/Archivo-latin.woff2')
    expect(src).toContain('../fonts/IBMPlexMono-latin-500.woff2')
    expect(src).toContain('../fonts/IBMPlexMono-latin-600.woff2')
    expect(src).toContain("weight: '100 900'")
    expect(src).toContain("weight: '500'")
    expect(src).toContain("weight: '600'")
    expect(src).toContain("'--slab-sans'")
    expect(src).toContain("'--slab-mono'")
    expect(src).toContain("display: 'swap'")
    expect(src).toContain("prop: 'font-stretch'")
    expect(src).toContain("'62% 125%'")
    expect(src).toContain('`${archivo.variable} ${plex.variable} slab-font`')
  })

  it('loads Archivo and IBM Plex Mono from checked-in files in YearStoryFonts', () => {
    const src = readFileSync(resolve(__dirname, '../components/year/YearStoryFonts.tsx'), 'utf8')
    expect(src).toContain("from 'next/font/local'")
    expect(src).toContain('../../app/fonts/Archivo-latin.woff2')
    expect(src).toContain('../../app/fonts/IBMPlexMono-latin-500.woff2')
    expect(src).toContain('../../app/fonts/IBMPlexMono-latin-600.woff2')
    expect(src).toContain("'--slab-sans'")
    expect(src).toContain("'--slab-mono'")
    expect(src).toContain('`${archivo.variable} ${plex.variable} slab-font`')
  })

  it('ships woff2 files for the checked-in cuts', () => {
    for (const name of [
      'Syne-latin.woff2',
      'Manrope-latin.woff2',
      'Anton-latin.woff2',
      'Archivo-latin.woff2',
      'IBMPlexMono-latin-500.woff2',
      'IBMPlexMono-latin-600.woff2',
    ]) {
      const bytes = readFileSync(resolve(__dirname, 'fonts', name))
      expect(bytes.subarray(0, 4).toString('ascii')).toBe('wOF2')
      expect(bytes.length).toBeGreaterThan(1000)
    }
  })
})
