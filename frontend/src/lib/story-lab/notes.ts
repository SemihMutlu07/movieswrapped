export type LabNote = {
  id: string
  text: string
  x: number
  y: number
  card: string
  device: string
  href: string
  at: string
}

const STORAGE_KEY = 'mw-lab-notes'

export function loadNotes(): LabNote[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) as LabNote[] : []
    return Array.isArray(parsed) ? parsed.filter((note) => note && typeof note.text === 'string') : []
  } catch {
    return []
  }
}

export function saveNotes(notes: LabNote[]): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes))
}

export function notesToMarkdown(notes: LabNote[]): string {
  if (notes.length === 0) return 'Not yok.'
  return notes.map((note) => {
    const where = `${note.card} · ${note.device}`
    return `- [${where}](${note.href}) — ${note.text.replace(/\s+/g, ' ').trim()}`
  }).join('\n')
}

export function encodeNotes(notes: LabNote[]): string {
  const json = JSON.stringify(notes.map((note) => ({
    t: note.text,
    x: Math.round(note.x * 1000) / 1000,
    y: Math.round(note.y * 1000) / 1000,
    c: note.card,
    d: note.device,
    h: note.href,
    a: note.at,
  })))
  return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeNotes(value: string | null): LabNote[] {
  if (!value) return []
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/')
    const json = decodeURIComponent(escape(atob(padded)))
    const rows = JSON.parse(json) as Array<{ t: string, x: number, y: number, c: string, d: string, h: string, a: string }>
    if (!Array.isArray(rows)) return []
    return rows.map((row, index) => ({
      id: `url-${index}-${row.a}`,
      text: String(row.t ?? ''),
      x: Number(row.x) || 0,
      y: Number(row.y) || 0,
      card: String(row.c ?? ''),
      device: String(row.d ?? ''),
      href: String(row.h ?? ''),
      at: String(row.a ?? ''),
    })).filter((note) => note.text)
  } catch {
    return []
  }
}
