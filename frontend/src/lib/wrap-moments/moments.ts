import type { Locale } from '@/i18n/locales'

/** What a wrap knows about someone, whichever source it came from (2026 diary or ZIP). */
export type MomentStats = {
  films: number
  logs: number
  /** Middle release year of the films, null with too few dated films. */
  medianYear: number | null
  /** Films released in the wrapped year. Null when the wrap is not about one year. */
  newReleases: number | null
  rewatches: number
  busiestDay: number
  streakDays: number
  topDirector: { name: string, count: number } | null
  average: number | null
  ratedCount: number
  reviews: number
}

export const PERSONA_IDS = ['timeTraveller', 'firstWeek', 'comfort', 'marathoner', 'completionist', 'toughCrowd', 'easyCrush', 'writer', 'regular', 'explorer'] as const
export type PersonaId = (typeof PERSONA_IDS)[number]

export function medianOf(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor((sorted.length - 1) / 2)]
}

/** How strong each signal is. 1 is the point where it becomes unusual. */
export function personaSignals(stats: MomentStats): [PersonaId, number][] {
  const films = Math.max(1, stats.films)
  const logs = Math.max(1, stats.logs)
  const rated = stats.average != null && stats.ratedCount >= 10
  return [
    ['timeTraveller', stats.medianYear == null ? 0 : 1 + (1995 - stats.medianYear) / 20],
    ['firstWeek', stats.newReleases == null ? 0 : stats.newReleases / films / 0.5],
    ['comfort', stats.rewatches >= 5 ? stats.rewatches / logs / 0.2 : 0],
    ['marathoner', stats.busiestDay / 5],
    ['completionist', (stats.topDirector?.count ?? 0) / Math.min(20, Math.max(6, films * 0.05))],
    ['toughCrowd', rated ? 1 + (2.9 - (stats.average ?? 0)) : 0],
    ['easyCrush', rated ? 1 + ((stats.average ?? 0) - 4) : 0],
    ['writer', stats.reviews >= 10 ? stats.reviews / logs / 0.6 : 0],
    ['regular', stats.streakDays / 8],
  ]
}

/**
 * The one thing that stands out most. Each signal is measured against the point
 * where it becomes unusual, and the strongest one wins, so the name always
 * comes from the person's own numbers.
 */
export function personaFor(stats: MomentStats): PersonaId {
  const [id, strength] = personaSignals(stats).reduce((best, next) => (next[1] > best[1] ? next : best))
  return strength >= 1 ? id : 'explorer'
}

/** Films per release decade, oldest first. Empty decades in between stay, so the gap shows. */
export function decadesOf(years: number[]): { decade: number, count: number }[] {
  if (years.length === 0) return []
  const counts = new Map<number, number>()
  for (const year of years) counts.set(Math.floor(year / 10) * 10, (counts.get(Math.floor(year / 10) * 10) ?? 0) + 1)
  const first = Math.min(...counts.keys())
  const last = Math.max(...counts.keys())
  return Array.from({ length: (last - first) / 10 + 1 }, (_, index) => ({ decade: first + index * 10, count: counts.get(first + index * 10) ?? 0 })).slice(-11)
}

/** Uppercase follows the name's own language: MARTIN SCORSESE, but CEM YILMAZ keeps its ı and i apart. */
export function nameLang(name: string): 'en' | 'tr' {
  return /[ğışĞİŞ]/.test(name) ? 'tr' : 'en'
}

function hash(text: string): number {
  let value = 7
  for (const letter of text) value = (value * 31 + letter.charCodeAt(0)) >>> 0
  return value
}

/** Same order every time for the same person, and the answer is not always first. */
export function orderOptions<T>(options: T[], seed: string): T[] {
  const shift = hash(seed) % options.length
  return [...options.slice(shift), ...options.slice(0, shift)]
}

type PersonaCopy = { name: string, line: string }

const en = {
  guess: 'Guess first',
  skip: 'Skip',
  askMonth: 'Which month did you watch the most films?',
  askDirector: 'Whose films did you watch most?',
  right: 'You know yourself.',
  wrong: 'Not this time.',
  answer: (name: string) => `It was ${name}.`,
  genreKicker: 'You kept coming back to',
  genreShare: (count: number, pct: number) => `${count} ${count === 1 ? 'film' : 'films'}, ${pct}% of everything you watched.`,
  eraKicker: 'Your taste was born in',
  eraLine: 'Half your films are older than this, half are newer.',
  eraNow: (year: number) => `At least half your films came out in ${year}. You watch them while they’re new.`,
  oldest: 'Oldest',
  newest: 'Newest',
  personaKicker: (user: string) => `@${user}, you are`,
  because: 'Here’s why',
  facts: {
    films: 'different films',
    medianYear: 'the middle of your films',
    newReleases: 'new releases',
    rewatches: 'rewatches',
    busiestDay: 'films in one day',
    streakDays: 'days in a row',
    topDirector: (name: string) => `films by ${name}`,
    average: 'average rating',
    reviews: 'reviews written',
  },
  personas: {
    timeTraveller: { name: 'The Time Traveller', line: 'Everyone else watched what came out. You went back for what lasted.' },
    firstWeek: { name: 'The First in Line', line: 'You were in your seat while everyone else was still reading about it.' },
    comfort: { name: 'The Comfort Watcher', line: 'You don’t finish with a film just because it ended.' },
    marathoner: { name: 'The Marathoner', line: 'One more? For you that was never a question.' },
    completionist: { name: 'The Completionist', line: 'You don’t like a director. You move in with them.' },
    toughCrowd: { name: 'The Tough Crowd', line: 'Films have to earn it with you. A good rating from you means something.' },
    easyCrush: { name: 'The Hopeless Romantic', line: 'You walk in wanting to love it, and most of the time you do.' },
    writer: { name: 'The Critic', line: 'The credits roll and you’re already writing.' },
    regular: { name: 'The Regular', line: 'Day after day, same seat. The projector knows you.' },
    explorer: { name: 'The Explorer', line: 'No single habit explains you. You go wherever a good film is.' },
  } satisfies Record<PersonaId, PersonaCopy>,
}

export type MomentCopy = typeof en

const tr: MomentCopy = {
  guess: 'Önce sen tahmin et',
  skip: 'Geç',
  askMonth: 'En çok filmi hangi ay izledin?',
  askDirector: 'En çok kimin filmlerini izledin?',
  right: 'Kendini iyi tanıyorsun.',
  wrong: 'Bu sefer olmadı.',
  answer: (name) => `Cevap: ${name}.`,
  genreKicker: 'Dönüp dolaşıp geldiğin tür',
  genreShare: (count, pct) => `${count} film. İzlediklerinin %${pct} kadarı.`,
  eraKicker: 'Zevkinin doğum yılı',
  eraLine: 'Filmlerinin yarısı bundan eski, yarısı yeni.',
  eraNow: (year) => `Filmlerinin en az yarısı ${year} yapımı. Filmleri daha yeniyken izliyorsun.`,
  oldest: 'En eski',
  newest: 'En yeni',
  personaKicker: (user) => `@${user}, sen`,
  because: 'Çünkü',
  facts: {
    films: 'farklı film',
    medianYear: 'filmlerinin orta noktası',
    newReleases: 'yeni film',
    rewatches: 'yeniden izleme',
    busiestDay: 'film, tek günde',
    streakDays: 'gün üst üste',
    topDirector: (name) => `${name} filmi`,
    average: 'ortalama puan',
    reviews: 'inceleme',
  },
  personas: {
    timeTraveller: { name: 'Zaman Yolcususun', line: 'Herkes yeni çıkanı izledi. Sen geriye gidip kalıcı olanı buldun.' },
    firstWeek: { name: 'Vizyon Takipçisisin', line: 'Herkes hakkında yazılanları okurken sen çoktan koltuğundaydın.' },
    comfort: { name: 'Sadık İzleyicisin', line: 'Bir film bitti diye seninle işi bitmiyor.' },
    marathoner: { name: 'Maratoncusun', line: 'Bir film daha mı? Senin için bu hiç soru olmadı.' },
    completionist: { name: 'Külliyatçısın', line: 'Bir yönetmeni sevmiyorsun, resmen yanına taşınıyorsun.' },
    toughCrowd: { name: 'Zor Beğenensin', line: 'Filmler senden puanı hak ederek alıyor. O yüzden iyi puanının değeri var.' },
    easyCrush: { name: 'Romantiksin', line: 'Filme sevmek için giriyorsun, çoğu zaman da seviyorsun.' },
    writer: { name: 'Eleştirmensin', line: 'Jenerik akarken sen çoktan yazmaya başlıyorsun.' },
    regular: { name: 'Müdavimsin', line: 'Her gün aynı koltuk. Makinist seni tanıyor.' },
    explorer: { name: 'Kâşifsin', line: 'Tek bir alışkanlık seni anlatmıyor. İyi film neredeyse oradasın.' },
  },
}

export function momentCopy(locale: Locale): MomentCopy {
  return locale === 'tr' ? tr : en
}

export type Fact = { value: string, label: string }

/** The number behind the name first, then up to two more. */
export function personaFacts(id: PersonaId, stats: MomentStats, locale: Locale): Fact[] {
  const f = momentCopy(locale).facts
  const n = (value: number) => value.toLocaleString(locale === 'tr' ? 'tr-TR' : 'en-US')
  const all: Record<string, Fact | null> = {
    timeTraveller: stats.medianYear ? { value: String(stats.medianYear), label: f.medianYear } : null,
    firstWeek: stats.newReleases ? { value: n(stats.newReleases), label: f.newReleases } : null,
    comfort: stats.rewatches > 1 ? { value: n(stats.rewatches), label: f.rewatches } : null,
    marathoner: stats.busiestDay > 1 ? { value: n(stats.busiestDay), label: f.busiestDay } : null,
    completionist: stats.topDirector && stats.topDirector.count > 1 ? { value: n(stats.topDirector.count), label: f.topDirector(stats.topDirector.name) } : null,
    toughCrowd: stats.average != null && stats.ratedCount > 0 ? { value: `★ ${stats.average.toFixed(1)}`, label: f.average } : null,
    writer: stats.reviews > 1 ? { value: n(stats.reviews), label: f.reviews } : null,
    regular: stats.streakDays > 1 ? { value: n(stats.streakDays), label: f.streakDays } : null,
    explorer: { value: n(stats.films), label: f.films },
  }
  const key = id === 'easyCrush' ? 'toughCrowd' : id
  const rest = ['explorer', 'completionist', 'marathoner', 'toughCrowd', 'writer', 'regular', 'comfort'].filter((item) => item !== key)
  return [key, ...rest].map((item) => all[item]).filter((fact): fact is Fact => Boolean(fact)).slice(0, 3)
}
