import { scoreOf } from './rating'

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'] as const
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const
const MONTH_LETTERS = ['O', 'Ş', 'M', 'N', 'M', 'H', 'T', 'A', 'E', 'E', 'K', 'A'] as const
const MONTH_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'] as const
const EN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const

export type DateLocale = 'en' | 'tr'

const FROM: Record<string, string> = {
  Ocak: 'Ocak’tan',
  Şubat: 'Şubat’tan',
  Mart: 'Mart’tan',
  Nisan: 'Nisan’dan',
  Mayıs: 'Mayıs’tan',
  Haziran: 'Haziran’dan',
  Temmuz: 'Temmuz’dan',
  Ağustos: 'Ağustos’tan',
  Eylül: 'Eylül’den',
  Ekim: 'Ekim’den',
  Kasım: 'Kasım’dan',
  Aralık: 'Aralık’tan',
}

const TO: Record<string, string> = {
  Ocak: 'Ocak’a',
  Şubat: 'Şubat’a',
  Mart: 'Mart’a',
  Nisan: 'Nisan’a',
  Mayıs: 'Mayıs’a',
  Haziran: 'Haziran’a',
  Temmuz: 'Temmuz’a',
  Ağustos: 'Ağustos’a',
  Eylül: 'Eylül’e',
  Ekim: 'Ekim’e',
  Kasım: 'Kasım’a',
  Aralık: 'Aralık’a',
}

export function monthName(month: number): string {
  return MONTHS[month - 1] ?? ''
}

export function monthLetter(month: number): string {
  return MONTH_LETTERS[month - 1] ?? ''
}

export function monthFrom(name: string): string {
  return FROM[name] ?? `${name}’dan`
}

export function monthTo(name: string): string {
  return TO[name] ?? `${name}’a`
}

export function partsOf(iso: string): { year: number, month: number, day: number } {
  const [year, month, day] = iso.split('-').map((part) => Number(part))
  return { year, month, day }
}

export function utcDay(iso: string): number {
  const { year, month, day } = partsOf(iso)
  return Date.UTC(year, month - 1, day)
}

export function dayDiff(start: string, end: string): number {
  return Math.round((utcDay(end) - utcDay(start)) / 86_400_000)
}

function monthLabel(month: number, style: 'full' | 'short', locale: DateLocale): string {
  const full = locale === 'en' ? EN_MONTHS : MONTHS
  const short = locale === 'en' ? EN_SHORT : MONTH_SHORT
  return (style === 'short' ? short[month - 1] : full[month - 1]) ?? ''
}

export function formatDayMonth(iso: string, style: 'upper' | 'full' | 'short', locale: DateLocale = 'tr'): string {
  const { month, day } = partsOf(iso)
  const name = monthLabel(month, style === 'short' ? 'short' : 'full', locale)
  const label = `${day} ${name}`
  return style === 'upper' ? label.toLocaleUpperCase(locale === 'en' ? 'en-US' : 'tr-TR') : label
}

export function formatRange(start: string, end: string, locale: DateLocale = 'tr'): string {
  const a = partsOf(start)
  const b = partsOf(end)
  if (a.month === b.month) return `${a.day}–${b.day} ${monthLabel(a.month, 'full', locale)}`
  return `${a.day} ${monthLabel(a.month, 'full', locale)}–${b.day} ${monthLabel(b.month, 'full', locale)}`
}

const FRONT = new Set(['e', 'i', 'ö', 'ü'])

function lastVowel(word: string): string {
  const letters = word.toLocaleLowerCase('tr-TR').match(/[aeıioöuü]/g)
  return letters ? letters[letters.length - 1] : 'e'
}

function hasTurkishLetters(word: string): boolean {
  return /[çğıöşüıÇĞİÖŞÜ]/.test(word)
}

/** Third-person possessive for a number, written on the digits: 6 → ’sı, 2026 → ’sı. */
export function numberPossessive(value: number): string {
  const digit = Math.abs(value) % 10
  const suffix = ['’ı', '’i', '’si', '’ü', '’ü', '’i', '’sı', '’si', '’i', '’u'][digit]
  return `${value}${suffix}`
}

/** Semih → Semih’in. Names only; years go through numberPossessive. */
export function namePossessive(name: string): string {
  const vowel = lastVowel(name)
  const front = FRONT.has(vowel)
  const rounded = vowel === 'o' || vowel === 'u' || vowel === 'ö' || vowel === 'ü'
  const mark = rounded ? (front ? 'ü' : 'u') : (front ? 'i' : 'ı')
  const last = name.toLocaleLowerCase('tr-TR').slice(-1)
  const endsWithVowel = 'aeıioöuü'.includes(last)
  return endsWithVowel ? `${name}’n${mark}` : `${name}’${mark}n`
}

/** Iron Man → Iron Man’den. Turkish titles follow vowel harmony; English titles use ’den. */
export function ablative(title: string): string {
  if (!hasTurkishLetters(title)) return `${title}’den`
  const front = FRONT.has(lastVowel(title))
  const last = title.toLocaleLowerCase('tr-TR').slice(-1)
  const hard = 'çfhkpsşt'.includes(last)
  const consonant = hard ? 't' : 'd'
  return `${title}’${consonant}${front ? 'en' : 'an'}`
}

export function dative(title: string): string {
  if (!hasTurkishLetters(title)) return `${title}’e`
  const front = FRONT.has(lastVowel(title))
  return `${title}’${front ? 'e' : 'a'}`
}

export function stars(rating: number | null): string {
  const score = scoreOf(rating)
  if (score == null) return ''
  const full = Math.floor(score)
  const half = score - full >= 0.5
  return `${'★'.repeat(full)}${half ? '½' : ''}`
}

export function filmCaption(film: { displayTitle: string, title: string, localTitle: string | null, year: number | null }): string {
  if (film.localTitle && film.localTitle !== film.title) {
    return film.year ? `${film.localTitle} (${film.title}, ${film.year})` : film.localTitle
  }
  return film.year ? `${film.title} (${film.year})` : film.title
}
