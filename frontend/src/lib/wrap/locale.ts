/**
 * The year wrap speaks the device's language. Seven locales; anything else is English.
 * `?lang=` in the address still wins, so a shared link can pin its language.
 * The rest of the site stays on the en/tr catalogs.
 */
export const WRAP_LOCALES = ['tr', 'en', 'es', 'pt', 'id', 'fr', 'zh'] as const
export type WrapLocale = (typeof WRAP_LOCALES)[number]

export const WRAP_DEFAULT_LOCALE: WrapLocale = 'en'

/** BCP 47 tag per wrap locale, for Intl date and number formatting. */
export const WRAP_TAGS: Record<WrapLocale, string> = {
  tr: 'tr-TR',
  en: 'en-US',
  es: 'es-ES',
  pt: 'pt-BR',
  id: 'id-ID',
  fr: 'fr-FR',
  zh: 'zh-TW',
}

/** One device language tag → wrap locale. Null when the tag is not one of ours. */
export function wrapLocaleFromTag(tag: string | null | undefined): WrapLocale | null {
  const code = String(tag || '').trim().toLowerCase()
  if (!code) return null
  const base = code.split(/[-_]/)[0]
  if (base === 'zh') return 'zh'
  if (base === 'pt') return 'pt'
  if (base === 'id' || base === 'in') return 'id'
  if (base === 'tr') return 'tr'
  if (base === 'es') return 'es'
  if (base === 'fr') return 'fr'
  if (base === 'en') return 'en'
  return null
}

/** `?lang=` values: `zh-tw`, `pt-br`, `in` and the short codes all land on a wrap locale. */
export function wrapLocaleFromQuery(value: string | null | undefined): WrapLocale | null {
  const raw = String(value || '').trim().toLowerCase()
  if (!raw) return null
  if (raw === 'zh-tw' || raw === 'zh-hant' || raw === 'zh') return 'zh'
  if (raw === 'pt-br' || raw === 'pt') return 'pt'
  return wrapLocaleFromTag(raw)
}

/** Explicit `?lang=` wins, then the first device language we speak, else English. */
export function resolveWrapLocale(languages: readonly string[] = [], query: string | null | undefined = null): WrapLocale {
  const explicit = wrapLocaleFromQuery(query)
  if (explicit) return explicit
  for (const tag of languages) {
    const hit = wrapLocaleFromTag(tag)
    if (hit) return hit
  }
  return WRAP_DEFAULT_LOCALE
}

/** The same decision in the browser, once there is a window. */
export function deviceWrapLocale(search?: string): WrapLocale {
  if (typeof window === 'undefined') return WRAP_DEFAULT_LOCALE
  const query = search ?? window.location.search
  const lang = new URLSearchParams(query).get('lang')
  const list = navigator.languages?.length ? navigator.languages : [navigator.language]
  return resolveWrapLocale(list.filter(Boolean), lang)
}
