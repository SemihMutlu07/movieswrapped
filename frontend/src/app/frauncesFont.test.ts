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
    const googleImport = src.split('\n').find((line) => line.includes("next/font/google"))
    expect(googleImport).toBeDefined()
    expect(googleImport).not.toMatch(/Fraunces/)
    expect(src).not.toMatch(/Fraunces\s*\(/)
  })

  it('ships woff2 files for the latin roman and italic cuts', () => {
    for (const name of ['Fraunces-latin.woff2', 'Fraunces-latin-italic.woff2']) {
      const bytes = readFileSync(resolve(__dirname, 'fonts', name))
      expect(bytes.subarray(0, 4).toString('ascii')).toBe('wOF2')
      expect(bytes.length).toBeGreaterThan(1000)
    }
  })
})
