import { describe, expect, it } from 'vitest'

import { decodeNotes, encodeNotes, notesToMarkdown, type LabNote } from './notes'
import { parseMotion, parseVariant } from './variant'

const sample: LabNote = {
  id: 'n1',
  text: 'Poster biraz daha aşağıda durabilir',
  x: 0.42,
  y: 0.18,
  card: '01-intro',
  device: 'desktop',
  href: 'https://example.test/lab?card=01-intro',
  at: '2026-12-10T00:00:00.000Z',
}

describe('lab notes', () => {
  it('round-trips through the share encoding and markdown', () => {
    const decoded = decodeNotes(encodeNotes([sample]))
    expect(decoded[0]).toMatchObject({
      text: sample.text,
      card: '01-intro',
      device: 'desktop',
      href: sample.href,
    })
    expect(notesToMarkdown(decoded)).toContain('Poster biraz daha aşağıda')
    expect(notesToMarkdown(decoded)).toContain(sample.href)
  })
})

describe('motion aliases', () => {
  it('maps the first lab’s motion names onto the measured presets', () => {
    expect(parseMotion('punch')).toBe('kinetic')
    expect(parseMotion('soft')).toBe('css')
    expect(parseVariant(new URLSearchParams('motion=snap')).motion).toBe('stagger')
  })
})
