import { scoreOf } from './rating'
import {
  ablative,
  dayDiff,
  dative,
  filmCaption,
  formatDayMonth,
  formatRange,
  monthFrom,
  monthLetter,
  monthName,
  monthTo,
  namePossessive,
  numberPossessive,
  stars,
  utcDay,
} from './turkish'
import type {
  DiaryFilm,
  DiaryReview,
  DirectorRun,
  PersonRun,
  StoryBuildInput,
  StoryFilm,
  StoryQuote,
  YearStory,
} from './types'

const STOP = new Set(`
a an the of and to in is it that for on with as at by from or be this his her they we you i me my your our not but so if just about into over after before then also very can will their them what when where who how which all some any no nor too own same other such only most both each per via
ve bir bu da de mi mı mu mü ki o ama için ile çok daha en gibi kadar sonra önce ben sen biz siz var yok değil olan olarak diye hem ya veya yani şey şu her hiç göre karşı sadece bile ise eğer çünkü fakat ancak pek az şimdi zaten işte onu bunu şunu bana sana bize size benim senin onun onların kendi seni beni bizi ta
film filmi filme filmin filmde filmden filmsin filmler filmleri filmlerin filmlere movie movies films filme filmes pelicula película peliculas películas filmnya filem 电影 影片 電影
iyi güzel fazla olduğunu böyle değil yok biraz ile
`.split(/\s+/).filter(Boolean))

const MARVEL = /iron man|avengers|thor|captain america|guardians of the galaxy|black panther|spider-man|eternals|doctor strange|ant-man|captain marvel|black widow|shang-chi/i

function cleanPosterPath(value: string | null | undefined): string | null {
  const path = value?.trim()
  if (!path || /^https?:\/\//i.test(path)) return null
  return path.startsWith('/') ? path : `/${path}`
}

function absolutePoster(value: string | null | undefined): string | null {
  const path = value?.trim()
  return path && /^https?:\/\//i.test(path) ? path : null
}

function toFilm(raw: DiaryFilm, index: number, localTitles: Record<string, string>): StoryFilm {
  const slug = (raw.slug || raw.title || `film-${index}`).trim()
  const localTitle = localTitles[slug] ?? null
  const title = raw.title?.trim() || slug
  return {
    title,
    localTitle,
    displayTitle: localTitle || title,
    year: raw.release_year ?? null,
    date: raw.watch_date,
    rating: scoreOf(raw.rating_fixed ?? raw.rating ?? null),
    rewatch: Boolean(raw.rewatch),
    slug,
    runtime: raw.runtime ?? null,
    cast: (raw.cast ?? []).filter(Boolean),
    directors: (raw.directors ?? []).filter(Boolean),
    genres: (raw.genres ?? []).filter((name): name is string => Boolean(name?.trim())),
    liked: typeof raw.liked === 'boolean' ? raw.liked : null,
    posterPath: cleanPosterPath(raw.tmdb_poster) ?? cleanPosterPath(raw.poster_url),
    posterUrl: absolutePoster(raw.poster_url) ?? absolutePoster(raw.tmdb_poster),
  }
}

function sortDiary(films: DiaryFilm[], localTitles: Record<string, string>, indexOffset = 0): StoryFilm[] {
  return films
    .map((film, index) => ({ film: toFilm(film, index + indexOffset, localTitles), index: index + indexOffset }))
    .sort((a, b) => a.film.date.localeCompare(b.film.date) || b.index - a.index)
    .map((item) => item.film)
}

function tokens(text: string): string[] {
  return text.toLocaleLowerCase('tr-TR').match(/[a-zçğıöşüâîû]+/g) ?? []
}

function reviewLines(text: string): string[] {
  return text.split(/\n+/).map((line) => line.trim()).filter(Boolean)
}

function findFilm(films: StoryFilm[], title: string, date?: string | null): StoryFilm | null {
  const key = title.trim().toLocaleLowerCase('tr-TR')
  const dated = films.find((film) => film.title.toLocaleLowerCase('tr-TR') === key && (!date || film.date === date))
  return dated ?? films.find((film) => film.title.toLocaleLowerCase('tr-TR') === key) ?? null
}

function quoteFrom(film: StoryFilm, text: string): StoryQuote {
  return {
    text: text.trim(),
    film,
    dateLabel: formatDayMonth(film.date, 'full'),
    stars: stars(film.rating),
  }
}


/** Up to four excerpts around the repeated word, each cut on word borders. */
function repeatedCards(films: StoryFilm[], reviews: DiaryReview[], word: string) {
  const cards: { film: StoryFilm, before: string, word: string, after: string }[] = []
  for (const review of reviews) {
    const text = (review.text ?? '').trim()
    if (!text || /https?:\/\/|youtu\.?be/i.test(text)) continue
    const film = findFilm(films, review.title, review.date)
    if (!film) continue
    const words = Array.from(text.matchAll(/[\p{L}]+/gu))
    const at = words.findIndex((item) => item[0].toLocaleLowerCase('tr-TR') === word)
    if (at < 0) continue
    const from = Math.max(0, at - 5)
    const to = Math.min(words.length - 1, at + 5)
    const start = words[from].index ?? 0
    const wordStart = words[at].index ?? 0
    const wordEnd = wordStart + words[at][0].length
    const end = (words[to].index ?? 0) + words[to][0].length
    const beforeRaw = text.slice(start, wordStart).replace(/\s+/g, ' ')
    const afterRaw = text.slice(wordEnd, end).replace(/\s+/g, ' ')
    const before = `${from > 0 ? '…' : ''}${beforeRaw.trim()}${/\s$/.test(beforeRaw) ? ' ' : ''}`
    const after = `${/^\s/.test(afterRaw) ? ' ' : ''}${afterRaw.trim()}${end < text.length ? '…' : ''}`
    cards.push({ film, before, word: text.slice(wordStart, wordEnd), after })
    if (cards.length >= 4) break
  }
  return cards
}

function oneLineQuotes(films: StoryFilm[], reviews: DiaryReview[]): StoryQuote[] {
  const found: StoryQuote[] = []
  for (const review of reviews) {
    const text = (review.text ?? '').trim()
    if (!text || text.includes('\n')) continue
    if (/https?:\/\/|youtu/i.test(text)) continue
    if (!/film/i.test(text) || text.length < 20 || text.length > 40) continue
    const film = findFilm(films, review.title, review.date)
    if (!film) continue
    found.push(quoteFrom(film, text))
  }
  found.sort((a, b) => a.text.length - b.text.length || a.film.date.localeCompare(b.film.date))
  return found
}

function densestWindow(films: StoryFilm[], maxGap: number): StoryFilm[] {
  let best: StoryFilm[] = []
  for (let start = 0; start < films.length; start += 1) {
    const run = [films[start]]
    for (let next = start + 1; next < films.length; next += 1) {
      if (dayDiff(films[start].date, films[next].date) > maxGap) break
      run.push(films[next])
    }
    if (run.length > best.length) best = run
  }
  return best
}

function clusterNoun(films: StoryFilm[]): string {
  if (films.length === 0) return 'film'
  const hits = films.filter((film) => MARVEL.test(film.title)).length
  return hits >= Math.ceil(films.length * 0.6) ? 'Marvel' : 'film'
}

function personRun(name: string, films: StoryFilm[]): PersonRun {
  const mine = films.filter((film) => film.cast.some((person) => person.toLocaleLowerCase('tr-TR') === name.toLocaleLowerCase('tr-TR')))
  const window = densestWindow(mine, 7)
  const outside = mine.filter((film) => !window.includes(film))
  const binge = window.length >= 4 ? {
    count: window.length,
    days: dayDiff(window[0].date, window[window.length - 1].date) + 1,
    fromTitle: window[0].title,
    toTitle: window[window.length - 1].title,
    rangeLabel: formatRange(window[0].date, window[window.length - 1].date),
    start: window[0].date,
    end: window[window.length - 1].date,
  } : null
  const strip = [
    window[0],
    window.length > 1 ? window[window.length - 1] : null,
    outside[0] ?? null,
  ].filter((film): film is StoryFilm => Boolean(film))
  const seen = new Set<string>()
  return {
    name,
    count: mine.length,
    films: mine,
    strip: strip.filter((film) => {
      const key = `${film.slug}:${film.date}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    }).slice(0, 3),
    binge,
  }
}

function shortName(name: string): string {
  if (name.length <= 12) return name
  const parts = name.split(/\s+/).filter(Boolean)
  return parts[parts.length - 1]?.replace(/\.$/, '') || name
}

function directorLabel(films: StoryFilm[]): string {
  const first = films[0]
  const last = films[films.length - 1]
  const span = dayDiff(first.date, last.date)
  const sameMonth = first.date.slice(5, 7) === last.date.slice(5, 7)
  if (span <= 20 && sameMonth) {
    const startDay = Number(first.date.slice(8, 10))
    const endDay = Number(last.date.slice(8, 10))
    return `hepsi ${span} günde (${startDay}–${endDay} ${monthName(Number(first.date.slice(5, 7)))})`
  }
  const from = monthFrom(monthName(Number(first.date.slice(5, 7))))
  const to = monthTo(monthName(Number(last.date.slice(5, 7))))
  return `${from} ${to}`
}

function topDirectors(films: StoryFilm[]): DirectorRun[] {
  const groups = new Map<string, StoryFilm[]>()
  for (const film of films) {
    for (const name of new Set(film.directors)) {
      const list = groups.get(name) ?? []
      list.push(film)
      groups.set(name, list)
    }
  }
  return [...groups.entries()]
    .map(([name, directed]) => {
      const ordered = [...directed].sort((a, b) => a.date.localeCompare(b.date))
      return {
        name,
        shortName: shortName(name),
        count: ordered.length,
        films: ordered,
        spanLabel: directorLabel(ordered),
        span: dayDiff(ordered[0].date, ordered[ordered.length - 1].date),
      }
    })
    .sort((a, b) => b.count - a.count || a.span - b.span || a.name.localeCompare(b.name, 'tr'))
    .slice(0, 2)
    .map((director) => ({
      name: director.name,
      shortName: director.shortName,
      count: director.count,
      films: director.films,
      spanLabel: director.spanLabel,
    }))
}

function clubFor(count: number, year: number, asOf: string) {
  const markers = [50, 100, 200, 300]
  const tier = [...markers].reverse().find((mark) => count >= mark) ?? markers[0]
  const next = markers.find((mark) => mark > count) ?? null
  const daysLeft = Math.max(0, dayDiff(asOf, `${year}-12-31`))
  const remaining = next ? Math.max(0, next - count) : 0
  const perDay = daysLeft > 0 && remaining > 0 ? (remaining / daysLeft).toFixed(1).replace('.', ',') : '0'
  return {
    tier,
    label: `${tier}+`,
    count,
    scaleMax: markers[markers.length - 1],
    markers,
    next,
    remaining,
    daysLeft,
    perDay,
  }
}

function spotlightFilms(person: string, films: StoryFilm[], extras: StoryFilm[], reviews: DiaryReview[]): StoryFilm[] {
  const pool = [...films, ...extras]
  const seen = new Set<string>()
  const picked: StoryFilm[] = []
  const add = (film: StoryFilm | null) => {
    if (!film) return
    const key = `${film.slug}:${film.date}`
    if (seen.has(key)) return
    seen.add(key)
    picked.push(film)
  }
  for (const film of pool) {
    if (film.cast.some((name) => name.toLocaleLowerCase('tr-TR') === person.toLocaleLowerCase('tr-TR'))) add(film)
  }
  const needle = person.toLocaleLowerCase('tr-TR')
  for (const review of reviews) {
    if (!(review.text ?? '').toLocaleLowerCase('tr-TR').includes(needle)) continue
    add(findFilm(pool, review.title, review.date))
  }
  return picked.sort((a, b) => a.date.localeCompare(b.date))
}

function spotlightQuote(person: string, reviews: DiaryReview[]): { text: string, title: string } | null {
  const needle = person.toLocaleLowerCase('tr-TR')
  const lines: { text: string, title: string }[] = []
  for (const review of reviews) {
    for (const line of reviewLines(review.text ?? '')) {
      if (line.length < 20 || line.length > 80) continue
      if (!line.toLocaleLowerCase('tr-TR').includes(needle)) continue
      lines.push({ text: line, title: review.title })
    }
  }
  lines.sort((a, b) => a.text.length - b.text.length)
  return lines[0] ?? null
}

export function isLetterboxdPoster(url: string | null | undefined): boolean {
  if (!url) return false
  try {
    const host = new URL(url).hostname.toLowerCase()
    return host === 'a.ltrbxd.com' || host.endsWith('.ltrbxd.com') || host === 'ltrbxd.com'
  } catch {
    return false
  }
}

function isTmdbPoster(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase()
    return host === 'image.tmdb.org' || host.endsWith('.tmdb.org')
  } catch {
    return false
  }
}

/**
 * Letterboxd poster first. A TMDB path or URL is the fallback.
 * Null means the film has no poster and must not be drawn as a title card.
 */
export function filmImageSrc(
  film: Pick<StoryFilm, 'posterPath' | 'posterUrl'>,
  mode: 'display' | 'export' = 'display',
): string | null {
  if (film.posterUrl && isLetterboxdPoster(film.posterUrl)) return film.posterUrl
  if (film.posterPath) {
    if (film.posterPath.startsWith('/demo/')) return film.posterPath
    const clean = film.posterPath.replace(/^\/+/, '')
    if (mode === 'export') {
      const base = (process.env.NEXT_PUBLIC_API_BASE || '').replace(/\/$/, '')
      if (base) return `${base}/tmdb-proxy/t/p/w780/${clean}`
    }
    return `https://image.tmdb.org/t/p/w780/${clean}`
  }
  if (film.posterUrl && isTmdbPoster(film.posterUrl)) return film.posterUrl
  if (film.posterUrl) return film.posterUrl
  return null
}

export function filmHasPoster(film: Pick<StoryFilm, 'posterPath' | 'posterUrl'>): boolean {
  return Boolean(filmImageSrc(film))
}

function laterFilm(left: StoryFilm | null, right: StoryFilm | null): StoryFilm | null {
  if (!left) return right
  if (!right) return left
  return left.date >= right.date ? left : right
}

function watchingStreak(films: StoryFilm[]): YearStory['streak'] {
  const dates = [...new Set(films.map((film) => film.date))].filter(Boolean).sort()
  if (dates.length === 0) return null
  let best = { start: dates[0], end: dates[0], days: 1 }
  let runStart = dates[0]
  let runDays = 1
  for (let index = 1; index < dates.length; index += 1) {
    if (dayDiff(dates[index - 1], dates[index]) === 1) {
      runDays += 1
    } else {
      if (runDays > best.days) best = { start: runStart, end: dates[index - 1], days: runDays }
      runStart = dates[index]
      runDays = 1
    }
  }
  if (runDays > best.days) best = { start: runStart, end: dates[dates.length - 1], days: runDays }
  const inRun = films.filter((film) => film.date >= best.start && film.date <= best.end && filmHasPoster(film))
  return {
    days: best.days,
    start: best.start,
    end: best.end,
    label: formatRange(best.start, best.end),
    films: inRun.slice(0, 4),
  }
}

function longestFilm(films: StoryFilm[]): StoryFilm | null {
  return films.reduce<StoryFilm | null>((best, film) => {
    const runtime = film.runtime ?? 0
    if (runtime <= 0) return best
    if (!best || runtime > (best.runtime ?? 0)) return film
    return best
  }, null)
}

function genreLeader(films: StoryFilm[]): YearStory['topGenre'] {
  const counts = new Map<string, number>()
  let seen = false
  for (const film of films) {
    for (const name of new Set(film.genres)) {
      seen = true
      counts.set(name, (counts.get(name) ?? 0) + 1)
    }
  }
  if (!seen) return null
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr'))[0]
  return top ? { name: top[0], count: top[1] } : null
}

export function buildYearStory(input: StoryBuildInput): YearStory {
  const localTitles = input.localTitles ?? {}
  const ordered = sortDiary(input.films, localTitles)
  const extras = sortDiary(input.extraWatches ?? [], localTitles, 10_000)

  const slugs = new Set(ordered.map((film) => film.slug))
  const rated = ordered.filter((film) => (film.rating ?? 0) > 0)
  const average = rated.length ? rated.reduce((sum, film) => sum + (film.rating ?? 0), 0) / rated.length : 0
  const minutes = ordered.reduce((sum, film) => sum + (film.runtime ?? 0), 0)
  const hours = Math.floor(minutes / 60)
  const fiveStars = ordered.filter((film) => film.rating === 5 && filmHasPoster(film))
  const months = Array.from({ length: 12 }, (_, index) => {
    const month = index + 1
    return {
      month,
      name: monthName(month),
      letter: monthLetter(month),
      count: ordered.filter((film) => Number(film.date.slice(5, 7)) === month).length,
    }
  })
  const peakMonth = months.reduce((best, month) => month.count > best.count ? month : best, months[0])
  const finishedMonths = months.filter((month) => {
    const lastDay = new Date(Date.UTC(input.year, month.month, 0)).getUTCDate()
    const end = `${input.year}-${String(month.month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
    return utcDay(input.asOf) >= utcDay(end)
  })
  const quietPool = finishedMonths.length > 0 ? finishedMonths : months
  const quietMonth = quietPool.reduce((best, month) => month.count < best.count ? month : best, quietPool[0])

  const counts = new Map<string, number>()
  for (const film of ordered) {
    for (const name of new Set(film.cast)) counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  const topActorName = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null
  const actor = topActorName ? personRun(topActorName, ordered) : null
  const binge = actor?.binge ? {
    rangeLabel: actor.binge.rangeLabel,
    start: actor.binge.start,
    end: actor.binge.end,
    fromTitle: actor.binge.fromTitle,
    toTitle: actor.binge.toTitle,
    days: actor.binge.days,
    count: actor.binge.count,
    noun: clusterNoun(actor.films.filter((film) => {
      const from = actor.films.find((item) => item.title === actor.binge?.fromTitle)
      const to = actor.films.find((item) => item.title === actor.binge?.toTitle)
      if (!from || !to) return false
      return film.date >= from.date && film.date <= to.date
    })),
  } : null

  const dayCounts = new Map<string, number>()
  for (const film of ordered) dayCounts.set(film.date, (dayCounts.get(film.date) ?? 0) + 1)
  const busiest = [...dayCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]
  const reviews = input.reviews.filter((review) => (review.text ?? '').trim())
  const wordList = reviews.flatMap((review) => (review.text ?? '').trim().split(/\s+/).filter(Boolean))
  const content = new Map<string, number>()
  for (const review of reviews) {
    for (const token of tokens(review.text ?? '')) {
      if (token.length < 3 || STOP.has(token)) continue
      content.set(token, (content.get(token) ?? 0) + 1)
    }
  }
  const ranked = [...content.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr'))
  const repeatedWord = ranked[0]
  const repeated = reviews.length >= 10 && repeatedWord && repeatedWord[1] >= 5
    ? { word: repeatedWord[0], count: repeatedWord[1], cards: repeatedCards(ordered, reviews, repeatedWord[0]) }
    : null
  const quotes = oneLineQuotes(ordered, input.reviews)
  const hero = quotes[0] ?? null
  const more = quotes.slice(1).sort((a, b) => b.text.length - a.text.length).slice(0, 2)

  const watchedForSpotlight = spotlightFilms(input.spotlight?.person ?? '', ordered, extras, input.reviews)
  const spoken = input.spotlight ? spotlightQuote(input.spotlight.person, input.reviews) : null
  const echoFilm = input.echo
    ? ordered.find((film) => film.slug === input.echo?.slug) ?? null
    : null
  const echoReview = echoFilm
    ? input.reviews.find((review) => review.title.toLocaleLowerCase('tr-TR') === echoFilm.title.toLocaleLowerCase('tr-TR'))
    : null
  const echoQuote = echoReview
    ? reviewLines(echoReview.text ?? '').find((line) => !/https?:\/\/|youtu\.?be/i.test(line)) ?? null
    : null

  const fanIndexes = fiveStars.length > 1
    ? [0.2, 0.55, 0.85].map((mark) => fiveStars[Math.min(fiveStars.length - 1, Math.floor(fiveStars.length * mark))])
    : []
  const ratedFilms = ordered.filter((film) => (film.rating ?? 0) > 0)
  const opening = ratedFilms[0] ?? ordered[0] ?? null
  const closing = ratedFilms.at(-1) ?? ordered.at(-1) ?? null
  const firstWatch = ordered[0] ?? null
  const lastWatch = laterFilm(ordered.at(-1) ?? null, extras.at(-1) ?? null)
  const hearted = ordered.filter((film) => film.liked === true)
  const hearts = ordered.some((film) => film.liked != null) ? hearted.length : null
  const rewatchFilms = [...ordered, ...extras].filter((film) => film.rewatch)
  const displayName = input.displayName?.trim() || input.username
  const fanSource = [opening, ...fanIndexes].filter((film): film is StoryFilm => Boolean(film))
  const seenFan = new Set<string>()
  const uniqueFan = fanSource.filter((film) => {
    if (seenFan.has(film.slug)) return false
    seenFan.add(film.slug)
    return true
  }).slice(0, 4)
  return {
    username: input.username,
    displayName,
    possessiveName: namePossessive(displayName),
    year: input.year,
    yearPossessive: numberPossessive(input.year),
    asOf: input.asOf,
    profileLabel: `movieswrapped.com/u/${input.username}`,
    films: ordered,
    opening,
    closing,
    firstWatch,
    lastWatch,
    streak: watchingStreak(ordered),
    longest: longestFilm(ordered),
    hearts,
    hearted,
    topGenre: genreLeader(ordered),
    rewatchFilms,
    stats: {
      logs: ordered.length,
      uniqueFilms: slugs.size,
      rewatches: ordered.filter((film) => film.rewatch).length,
      releasesThisYear: ordered.filter((film) => film.year === input.year).length,
      minutes,
      hours,
      days: Math.floor(hours / 24),
      leftoverHours: hours % 24,
      ratedCount: rated.length,
      average: Number(average.toFixed(2)),
      fiveStarCount: ordered.filter((film) => film.rating === 5).length,
    },
    months,
    peakMonth: { name: peakMonth.name, count: peakMonth.count },
    quietMonth: { name: quietMonth.name, count: quietMonth.count },
    binge,
    busiestDay: busiest
      ? { date: busiest[0], label: formatDayMonth(busiest[0], 'full'), count: busiest[1] }
      : { date: input.asOf, label: '', count: 0 },
    reviews: {
      count: input.reviews.length,
      words: wordList.length,
      avgChars: reviews.length ? Math.round(reviews.reduce((sum, review) => sum + (review.text ?? '').length, 0) / reviews.length) : 0,
      turkishPct: input.reviews.length ? Math.round(100 * input.reviews.filter((review) => review.lang === 'tr').length / input.reviews.length) : 0,
      youtubeMentions: input.reviews.filter((review) => /youtube|youtu\.be/i.test(review.text ?? '')).length,
      topWord: ranked[0] ? { word: ranked[0][0], count: ranked[0][1] } : null,
      chips: ranked.slice(1, 4).map(([word, count]) => ({ word, count })),
      repeated,
    },
    quotes: { hero, more },
    actor,
    directors: topDirectors(ordered),
    spotlight: input.spotlight ? {
      person: input.spotlight.person,
      kicker: input.spotlight.kicker,
      films: watchedForSpotlight,
      quote: spoken?.text ?? null,
      credit: spoken ? `SEN, ${spoken.title.toLocaleUpperCase('tr-TR')} İNCELEMESİ` : '',
    } : null,
    echo: input.echo ? {
      kicker: input.echo.kicker,
      lines: input.echo.lines,
      film: echoFilm,
      quote: echoQuote,
      credit: echoFilm ? `SEN, ${formatDayMonth(echoFilm.date, 'upper')}` : '',
    } : null,
    fan: uniqueFan,
    fiveStars: fiveStars.slice(0, 6),
    sharePosters: fiveStars.slice(0, 4),
    club: clubFor(slugs.size, input.year, input.asOf),
  }
}

export function filmLine(film: StoryFilm | null | undefined): string {
  return film ? filmCaption(film) : ''
}

export function spokenTitle(title: string): string {
  const [head, ...rest] = title.split(':')
  if (rest.length > 0 && /^avengers$/i.test(head.trim())) return rest.join(':').trim()
  return title
}

export function bingeSentence(story: YearStory, locale: 'en' | 'tr' = 'tr'): string | null {
  if (!story.binge) return null
  const { fromTitle, toTitle, days, count, noun, start, end, rangeLabel } = story.binge
  const range = start && end ? formatRange(start, end, locale) : rangeLabel
  if (locale === 'en') return `${range}: ${count} ${count === 1 ? 'film' : 'films'} in ${days} ${days === 1 ? 'day' : 'days'}.`
  return `${range}: ${ablative(spokenTitle(fromTitle))} ${dative(spokenTitle(toTitle))} ${days} günde ${count} ${noun}.`
}

export { stars, filmCaption, utcDay }
