export type DiaryFilm = {
  title: string
  release_year?: number | null
  watch_date: string
  rating?: number | null
  rating_fixed?: number | null
  rewatch?: boolean
  slug?: string | null
  runtime?: number | null
  cast?: string[] | null
  directors?: string[] | null
  tmdb_poster?: string | null
  /** Absolute poster URL (including a.ltrbxd.com). Used as-is when present. */
  poster_url?: string | null
  genres?: string[] | null
  /** Letterboxd like (the heart). Null when the export did not say. */
  liked?: boolean | null
}

export type DiaryReview = {
  title: string
  date?: string | null
  lang?: string | null
  text?: string | null
  rewatch?: boolean
  url?: string | null
}

export type StoryFilm = {
  title: string
  localTitle: string | null
  /** Turkish title when we have one, otherwise the diary title. */
  displayTitle: string
  year: number | null
  date: string
  rating: number | null
  rewatch: boolean
  slug: string
  runtime: number | null
  cast: string[]
  directors: string[]
  genres: string[]
  liked: boolean | null
  posterPath: string | null
  posterUrl: string | null
}

export type StoryQuote = {
  text: string
  film: StoryFilm
  dateLabel: string
  stars: string
}

export type PersonRun = {
  name: string
  count: number
  films: StoryFilm[]
  /** Posters for the strip: cluster bookends, then one film outside it. */
  strip: StoryFilm[]
  binge: {
    count: number
    days: number
    fromTitle: string
    toTitle: string
    rangeLabel: string
    start: string
    end: string
  } | null
}

export type DirectorRun = {
  name: string
  shortName: string
  count: number
  films: StoryFilm[]
  /** "hepsi 13 günde (5–18 Şubat)" or "Nisan’dan Haziran’a". */
  spanLabel: string
}

export type YearStory = {
  username: string
  displayName: string
  possessiveName: string
  year: number
  yearPossessive: string
  asOf: string
  profileLabel: string
  films: StoryFilm[]
  /** First and last rated watches. An unrated log on the same morning stays in `films`. */
  opening: StoryFilm | null
  closing: StoryFilm | null
  /** Chronological first log, including an unrated one. */
  firstWatch: StoryFilm | null
  /** Chronological last log, including a review-only watch such as the 7 Dec Dune rewatch. */
  lastWatch: StoryFilm | null
  streak: {
    days: number
    start: string
    end: string
    label: string
    films: StoryFilm[]
  } | null
  longest: StoryFilm | null
  /** Null when no row says whether it was liked. */
  hearts: number | null
  hearted: StoryFilm[]
  topGenre: { name: string, count: number } | null
  /** Diary rewatches plus review-only rewatches that are not in the diary file. */
  rewatchFilms: StoryFilm[]
  stats: {
    logs: number
    uniqueFilms: number
    rewatches: number
    releasesThisYear: number
    minutes: number
    hours: number
    days: number
    leftoverHours: number
    ratedCount: number
    average: number
    fiveStarCount: number
    /** False when the diary did not say which logs were rewatches. */
    rewatchesKnown?: boolean
  }
  months: { month: number, name: string, letter: string, count: number }[]
  peakMonth: { name: string, count: number }
  quietMonth: { name: string, count: number }
  binge: {
    rangeLabel: string
    start: string
    end: string
    fromTitle: string
    toTitle: string
    days: number
    count: number
    noun: string
  } | null
  busiestDay: { date: string, label: string, count: number }
  reviews: {
    count: number
    words: number
    avgChars: number
    turkishPct: number
    youtubeMentions: number
    topWord: { word: string, count: number } | null
    chips: { word: string, count: number }[]
    repeated: {
      word: string
      count: number
      cards: { film: StoryFilm, before: string, word: string, after: string }[]
    } | null
  }
  quotes: { hero: StoryQuote | null, more: StoryQuote[] }
  actor: PersonRun | null
  directors: DirectorRun[]
  spotlight: {
    person: string
    kicker: string
    films: StoryFilm[]
    quote: string | null
    credit: string
  } | null
  echo: {
    kicker: string
    lines: string[]
    film: StoryFilm | null
    quote: string | null
    credit: string
  } | null
  fan: StoryFilm[]
  fiveStars: StoryFilm[]
  sharePosters: StoryFilm[]
  club: {
    tier: number
    label: string
    count: number
    scaleMax: number
    markers: number[]
    next: number | null
    remaining: number
    daysLeft: number
    perDay: string
  }
}

export type StoryBuildInput = {
  username: string
  displayName?: string
  year: number
  asOf: string
  films: DiaryFilm[]
  reviews: DiaryReview[]
  /** Watches the diary export missed but a review (or the owner) confirms. */
  extraWatches?: DiaryFilm[]
  localTitles?: Record<string, string>
  spotlight?: { person: string, kicker: string }
  echo?: { slug: string, kicker: string, lines: string[] }
}
