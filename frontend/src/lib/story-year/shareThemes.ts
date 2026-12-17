export const SHARE_THEME_IDS = ['ink', 'flame', 'paper', 'cobalt', 'pink'] as const
export type ShareThemeId = (typeof SHARE_THEME_IDS)[number]

export type ShareTheme = {
  id: ShareThemeId
  label: string
  bg: string
  fg: string
  hi: string
  font: string
}

export const SHARE_THEMES: Record<ShareThemeId, ShareTheme> = {
  ink: { id: 'ink', label: 'Gece', bg: '#14110F', fg: '#F4EFE4', hi: '#00E054', font: 'var(--slab-sans), sans-serif' },
  flame: { id: 'flame', label: 'Alev', bg: '#FF4A1C', fg: '#1A120E', hi: '#FFF4E8', font: 'var(--slab-sans), sans-serif' },
  paper: { id: 'paper', label: 'Kâğıt', bg: '#F3EBDD', fg: '#1A120E', hi: '#C2410C', font: 'Georgia, "Iowan Old Style", serif' },
  cobalt: { id: 'cobalt', label: 'Kobalt', bg: '#1C2BFF', fg: '#F4F7FF', hi: '#E6FF3D', font: 'var(--slab-sans), sans-serif' },
  pink: { id: 'pink', label: 'Pembe', bg: '#FFB7D5', fg: '#2A1020', hi: '#7A1F4D', font: 'Georgia, "Iowan Old Style", serif' },
}

export function shareTheme(id: string | null | undefined): ShareTheme {
  if (id && id in SHARE_THEMES) return SHARE_THEMES[id as ShareThemeId]
  return SHARE_THEMES.ink
}
