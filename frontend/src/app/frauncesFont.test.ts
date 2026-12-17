import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('Fraunces font', () => {
  it('loads Fraunces from local files instead of Google Fonts', () => {
    const src = readFileSync(resolve(__dirname, 'RootDocument.tsx'), 'utf8')
    expect(src).toContain("from 'next/font/local'")
    expect(src).toContain('./fonts/Fraunces-latin.woff2')
    expect(src).toContain('./fonts/Fraunces-latin-italic.woff2')
    expect(src).toContain("'--font-fraunces'")
    expect(src).not.toContain("next/font/google")
    expect(src).not.toMatch(/Fraunces\s*\(/)
    const css = readFileSync(resolve(__dirname, 'globals.css'), 'utf8')
    for (const file of [
      'Manrope-latin.woff2',
      'Manrope-latin-ext.woff2',
      'Syne-latin.woff2',
      'Syne-latin-ext.woff2',
      'Anton-latin.woff2',
      'Anton-latin-ext.woff2',
    ]) {
      expect(css).toContain(`./fonts/${file}`)
    }
  })

  it('ships woff2 files for the latin roman and italic cuts', () => {
    for (const name of [
      'Fraunces-latin.woff2',
      'Fraunces-latin-italic.woff2',
      'Manrope-latin.woff2',
      'Syne-latin.woff2',
      'Anton-latin.woff2',
    ]) {
      const bytes = readFileSync(resolve(__dirname, 'fonts', name))
      expect(bytes.subarray(0, 4).toString('ascii')).toBe('wOF2')
      expect(bytes.length).toBeGreaterThan(1000)
    }
  })
})
