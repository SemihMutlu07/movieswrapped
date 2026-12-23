import { useOptionalI18n } from '@/i18n/I18nProvider';
import type { Locale } from '@/i18n/locales';

/**
 * Text of the ZIP results page. Counts are functions so each language handles
 * its own plural: Turkish keeps the noun singular after a number.
 */
const nf = (locale: Locale, value: number) => value.toLocaleString(locale === 'tr' ? 'tr-TR' : 'en-US');
const s = (count: number, one: string, other = `${one}s`) => (count === 1 ? one : other);

const en = {
  yourWrapped: ['Your ', ' Wrapped'],
  tagline: 'Everything in your Letterboxd export, counted.',
  rangeOn: (day: string) => day,
  rangeFrom: (start: string, end: string) => `${start} to ${end}`,
  rangeMonth: 'The past month',
  rangeYear: 'The past year',
  rangeAll: 'Your full Letterboxd history',
  percent: (value: string) => value,
  decadeName: (decade: string) => decade,
  scaleDescription: (text: string) => text,
  close: 'Close',
  showMoreFilms: 'Show more films',
  poster: (title: string) => `${title} poster`,
  films: (n: number) => `${nf('en', n)} ${s(n, 'film')}`,
  avg: (value: string) => `★ ${value} avg`,
  unknown: 'Unknown',
  // hero
  filmsLabel: 'Films',
  avgRating: 'Average rating',
  topGenre: 'Top genre',
  wakingTime: 'of your waking time spent on films',
  wakingInfo: 'Your film hours divided by about 16 waking hours a day, over the time your diary covers. Never more than 100%.',
  hoursWatched: 'Hours watched',
  hours: (n: number) => `${nf('en', n)}h`,
  peakDecade: (n: number) => `${nf('en', n)} ${s(n, 'film')} · your peak decade`,
  avatar: (user: string) => `${user}’s Letterboxd avatar`,
  notAvailable: 'N/A',
  // film lists
  allWatched: 'All watched films',
  ratedFilms: 'Your rated films',
  filmsBy: (name: string) => `Films by ${name}`,
  filmsStarring: (name: string) => `Films starring ${name}`,
  genreFilms: (genre: string) => `${genre} films`,
  decadeFilms: (decade: string) => `Films from the ${decade}`,
  shelf: 'Film shelf',
  shelfLabel: (name: string) => `${name}: film shelf`,
  youWatched: (n: number) => `${nf('en', n)} ${s(n, 'film')} you watched`,
  // people
  directors: 'Directors',
  cast: 'Cast',
  mostWatched: 'Most watched',
  highestRated: 'Highest rated',
  noRatings: 'This export has no ratings',
  directorHint: 'Your average rating for each director, with at least 3 films rated',
  actorHint: 'Your average rating for each actor, with at least 3 films rated',
  showFilmsWith: (name: string) => `Show films with ${name}`,
  showMore: (n: number) => `Show ${n} more`,
  // cinema scale
  scaleTitle: 'Your Cinema Scale',
  scaleSubtitle: 'How adventurous is your film taste?',
  scaleMessages: ['Mostly blockbusters', 'Mostly mainstream', 'Popular taste with some variety', 'A balanced mix', 'More varied than most', 'Very varied', 'Highly adventurous', 'As adventurous as it gets'],
  percentile: (n: number) => `More adventurous than ${n}% of viewers`,
  balanced: 'Balanced',
  arthouse: 'Arthouse',
  axes: { geography: 'Countries', temporal: 'Decades', languages: 'Languages', volume: 'Volume', genres: 'Genres', directors: 'Directors' },
  axisInfo: {
    geography: 'How evenly your films spread across countries. If more than 80% come from one country, this score is capped.',
    temporal: 'How evenly your films spread across decades, and how old your typical film is. Mostly recent films keep it low.',
    languages: 'How many original languages your films cover. If one language is more than 85% of them, the score drops.',
    volume: 'How many films you have logged. Each extra film counts a little less than the one before.',
    genres: 'How evenly your films spread across genres.',
    directors: 'How much of your watching goes to your top 3 directors. The more directors you explore, the higher the score.',
  },
  yourScore: (value: number, max: number | undefined) => `Your score: ${value}/${max}`,
  challenge: 'Think your friends can beat your score?',
  // history and ratings
  historyTitle: 'Film history',
  historySubtitle: 'The decades your films come from',
  ratingTitle: 'Your ratings',
  ratingSubtitle: 'How you rate films',
  bucketLabel: (label: string) => `Films rated ${label}`,
  byCommunity: (n: number) => `${nf('en', n)} ${s(n, 'film')}, highest community rating first`,
  closeBucket: 'Close rated films',
  communityShort: (value: string) => `community ★ ${value}`,
  decade: 'Decade',
  byYear: (n: number) => `${nf('en', n)} ${s(n, 'film')}, oldest first`,
  closeDecade: 'Close decade films',
  unrated: 'not rated',
  // languages
  languagesTitle: 'Languages',
  languagesSubtitle: 'The languages you watch in',
  languagesCount: (n: number) => s(n, 'language'),
  languageShare: (pct: number) => `${pct}% of your films`,
  languageFilms: (name: string) => `${name} films`,
  language: 'Language',
  watched: (n: number) => `${nf('en', n)} ${s(n, 'film')} watched`,
  moreInDiary: (n: number) => `+ ${n} more in your diary`,
  // film card
  unknownDirector: 'Unknown director',
  runtime: 'Runtime',
  minutes: (n: number) => `${n} min`,
  vsCommunity: 'vs community',
  openLetterboxd: 'Open on Letterboxd',
  // outliers
  outliersSubtitle: (avg: string) => `Where you disagree most with everyone else · your average ★ ${avg}`,
  ratedHigher: 'Rated higher',
  ratedLower: 'Rated lower',
  noneHigher: 'No films you rated above the community average.',
  noneLower: 'No films you rated below the community average.',
  viewDetails: 'View details',
  versus: (mine: string, theirs: string) => `★ ${mine} vs community ${theirs}`,
  // reviews
  reviewsTitle: 'Your reviews',
  reviewsWithText: (n: number) => `${nf('en', n)} ${s(n, 'review')} with text`,
  totalLikes: (n: number) => `${nf('en', n)} total ${s(n, 'like')}`,
  writtenReviews: (n: number) => `written ${s(n, 'review')}`,
  wordsPerReview: 'words per review on average',
  likesOnReviews: 'total likes on your reviews',
  longest: { characters: 'characters in your longest review', words: 'words in your longest review' } as Record<string, string>,
  loyalFan: 'Your most loyal fan',
  reviewsLiked: 'reviews liked',
  topWords: 'Most used words · tap to filter',
  filtering: (n: number) => [`Filter: “`, `” · ${n} ${s(n, 'review')}`],
  clear: 'Clear',
  showingSix: (n: number) => `Showing 6 of ${n} reviews`,
  noneContaining: ['No reviews with “', '”'],
  clearFilter: 'Clear filter',
  topLiked: 'Your most liked reviews',
  tapToExpand: 'tap to open',
  sortHelp: 'Sort by likes, by length, or find long reviews nobody has liked yet.',
  sortedByLength: 'Longest first. Letterboxd exports don’t include likes.',
  linkOnly: (n: number) => ` ${n} link-only ${s(n, 'review')} hidden.`,
  sortLikes: 'Most liked',
  sortLength: 'Longest',
  sortGems: 'Hidden gems',
  showMoreReviews: 'Show more reviews',
  namesUnavailable: ' · names unavailable',
  someNamesUnavailable: '· some names unavailable',
  likedBy: 'Liked by',
  showLess: 'Show less',
  readMore: 'Read more',
  shortReview: 'short review',
  words: (n: number) => `${n} ${s(n, 'word')}`,
  // footer
  questions: 'Questions or feedback?',
  contact: 'Get in touch',
};

export type ResultsCopy = typeof en;

const tr: ResultsCopy = {
  yourWrapped: ['', ' Özetin'],
  tagline: 'Letterboxd dışa aktarımındaki her şey, sayılmış hâliyle.',
  rangeOn: (day) => day,
  rangeFrom: (start, end) => `${start} – ${end}`,
  rangeMonth: 'Son bir ay',
  rangeYear: 'Son bir yıl',
  rangeAll: 'Letterboxd geçmişinin tamamı',
  percent: (value) => `%${value.replace('%', '')}`,
  decadeName: (decade) => (/^\d{4}s$/.test(decade) ? `${decade.slice(0, 4)}${decadeSuffix(Number(decade.slice(0, 4))).slice(0, 4)}` : decade),
  scaleDescription: (text) => SCALE_TR[text] ?? text,
  close: 'Kapat',
  showMoreFilms: 'Daha fazla film göster',
  poster: (title) => `${title} afişi`,
  films: (n) => `${nf('tr', n)} film`,
  avg: (value) => `ort. ★ ${value}`,
  unknown: 'Bilinmiyor',
  filmsLabel: 'Film',
  avgRating: 'Ortalama puan',
  topGenre: 'En çok izlenen tür',
  wakingTime: 'uyanık geçen zamanının filme giden kısmı',
  wakingInfo: 'Film saatlerin, günlüğünün kapsadığı süredeki uyanık saatlerine bölündü (günde yaklaşık 16 saat). %100’ü geçmez.',
  hoursWatched: 'İzlenen saat',
  hours: (n) => `${nf('tr', n)} sa`,
  peakDecade: (n) => `${nf('tr', n)} film · en çok izlediğin on yıl`,
  avatar: (user) => `${user} Letterboxd profil fotoğrafı`,
  notAvailable: 'Yok',
  allWatched: 'İzlediğin bütün filmler',
  ratedFilms: 'Puanladığın filmler',
  filmsBy: (name) => `Yönetmen: ${name}`,
  filmsStarring: (name) => `Oyuncu: ${name}`,
  genreFilms: (genre) => `Tür: ${genre}`,
  decadeFilms: (decade) => `${decade.slice(0, 4)}${decadeSuffix(Number(decade.slice(0, 4)))} filmleri`,
  shelf: 'Film rafı',
  shelfLabel: (name) => `${name}: film rafı`,
  youWatched: (n) => `${nf('tr', n)} film izledin`,
  directors: 'Yönetmenler',
  cast: 'Oyuncular',
  mostWatched: 'En çok izlenen',
  highestRated: 'En yüksek puanlı',
  noRatings: 'Bu dışa aktarımda puan yok',
  directorHint: 'En az 3 filmini puanladığın yönetmenlere verdiğin ortalama puan',
  actorHint: 'En az 3 filmini puanladığın oyunculara verdiğin ortalama puan',
  showFilmsWith: (name) => `${name} filmlerini göster`,
  showMore: (n) => `${n} tane daha göster`,
  scaleTitle: 'Sinema ölçeğin',
  scaleSubtitle: 'Film zevkin ne kadar maceracı?',
  scaleMessages: ['Çoğunlukla gişe filmleri', 'Çoğunlukla ana akım', 'Popüler ama çeşitli', 'Dengeli bir karışım', 'Çoğu kişiden daha çeşitli', 'Çok çeşitli', 'Oldukça maceracı', 'Bundan daha maceracısı zor'],
  percentile: (n) => `İzleyicilerin %${n} kadarından daha maceracı`,
  balanced: 'Dengeli',
  arthouse: 'Sanat sineması',
  axes: { geography: 'Ülkeler', temporal: 'On yıllar', languages: 'Diller', volume: 'Film sayısı', genres: 'Türler', directors: 'Yönetmenler' },
  axisInfo: {
    geography: 'Filmlerin ülkelere ne kadar dengeli dağıldığı. %80’den fazlası tek ülkedense bu puan sınırlanır.',
    temporal: 'Filmlerin on yıllara ne kadar dengeli dağıldığı ve tipik filminin ne kadar eski olduğu. Çoğunlukla yeni film izlemek puanı düşürür.',
    languages: 'Filmlerinin kaç özgün dilde olduğu. Tek dil %85’i geçerse puan düşer.',
    volume: 'Kaç film logladığın. Eklenen her film bir öncekinden biraz daha az sayılır.',
    genres: 'Filmlerin türlere ne kadar dengeli dağıldığı.',
    directors: 'İzlediklerinin ne kadarının en çok izlediğin 3 yönetmene gittiği. Ne kadar çok yönetmen keşfedersen puan o kadar yükselir.',
  },
  yourScore: (value, max) => `Puanın: ${value}/${max}`,
  challenge: 'Arkadaşların puanını geçebilir mi?',
  historyTitle: 'Film geçmişin',
  historySubtitle: 'Filmlerinin geldiği on yıllar',
  ratingTitle: 'Puanların',
  ratingSubtitle: 'Filmlere nasıl puan veriyorsun',
  bucketLabel: (label) => `${label} verdiğin filmler`,
  byCommunity: (n) => `${nf('tr', n)} film, topluluk puanı en yüksek olan önce`,
  closeBucket: 'Puanlanan filmleri kapat',
  communityShort: (value) => `topluluk ★ ${value}`,
  decade: 'On yıl',
  byYear: (n) => `${nf('tr', n)} film, en eskisi önce`,
  closeDecade: 'On yılın filmlerini kapat',
  unrated: 'puansız',
  languagesTitle: 'Diller',
  languagesSubtitle: 'Hangi dillerde film izliyorsun',
  languagesCount: () => 'dil',
  languageShare: (pct) => `filmlerinin %${pct} kadarı`,
  languageFilms: (name) => `${name} filmler`,
  language: 'Dil',
  watched: (n) => `${nf('tr', n)} film izlendi`,
  moreInDiary: (n) => `Günlüğünde ${n} tane daha var`,
  unknownDirector: 'Yönetmen bilinmiyor',
  runtime: 'Süre',
  minutes: (n) => `${n} dk`,
  vsCommunity: 'topluluğa göre',
  openLetterboxd: 'Letterboxd’da aç',
  outliersSubtitle: (avg) => `Herkesten en çok ayrıştığın filmler · ortalaman ★ ${avg}`,
  ratedHigher: 'Daha yüksek',
  ratedLower: 'Daha düşük',
  noneHigher: 'Topluluk ortalamasının üstünde puan verdiğin film yok.',
  noneLower: 'Topluluk ortalamasının altında puan verdiğin film yok.',
  viewDetails: 'Ayrıntılar',
  versus: (mine, theirs) => `★ ${mine} · topluluk ${theirs}`,
  reviewsTitle: 'İncelemelerin',
  reviewsWithText: (n) => `${nf('tr', n)} yazılı inceleme`,
  totalLikes: (n) => `toplam ${nf('tr', n)} beğeni`,
  writtenReviews: () => 'yazılı inceleme',
  wordsPerReview: 'inceleme başına ortalama kelime',
  likesOnReviews: 'incelemelerine gelen toplam beğeni',
  longest: { characters: 'karakter, en uzun incelemen', words: 'kelime, en uzun incelemen' },
  loyalFan: 'En sadık hayranın',
  reviewsLiked: 'inceleme beğendi',
  topWords: 'En çok kullandığın kelimeler · filtrelemek için dokun',
  filtering: (n) => ['Filtre: “', `” · ${n} inceleme`],
  clear: 'Temizle',
  showingSix: (n) => `${n} incelemenin 6’sı gösteriliyor`,
  noneContaining: ['İçinde “', '” geçen inceleme yok'],
  clearFilter: 'Filtreyi temizle',
  topLiked: 'En çok beğenilen incelemelerin',
  tapToExpand: 'açmak için dokun',
  sortHelp: 'Beğeniye ya da uzunluğa göre sırala veya henüz kimsenin beğenmediği uzun incelemeleri bul.',
  sortedByLength: 'En uzunu önce. Letterboxd dışa aktarımında beğeni sayısı olmaz.',
  linkOnly: (n) => ` Yalnızca bağlantı içeren ${n} inceleme gizlendi.`,
  sortLikes: 'En beğenilen',
  sortLength: 'En uzun',
  sortGems: 'Gözden kaçan',
  showMoreReviews: 'Daha fazla inceleme göster',
  namesUnavailable: ' · isimler yok',
  someNamesUnavailable: '· bazı isimler eksik',
  likedBy: 'Beğenenler',
  showLess: 'Daha az göster',
  readMore: 'Devamını oku',
  shortReview: 'kısa inceleme',
  words: (n) => `${n} kelime`,
  questions: 'Sorun ya da önerin mi var?',
  contact: 'Bize yaz',
};

/** The backend describes the score in English (compute_cinema_scale). */
const SCALE_TR: Record<string, string> = {
  'Exceptional diversity across geography, eras, and languages.': 'Ülke, dönem ve dil çeşitliliğin olağanüstü.',
  'You actively seek international and historically rich cinema.': 'Farklı ülkelerin ve dönemlerin sinemasını özellikle arıyorsun.',
  'Strong appreciation for diverse genres, directors, and origins.': 'Farklı türleri, yönetmenleri ve ülkeleri seviyorsun.',
  'A healthy mix of mainstream hits and off-the-beaten-path picks.': 'Popüler filmlerle az bilinenlerin güzel bir karışımı.',
  'You venture beyond the mainstream more often than most.': 'Ana akımın dışına çoğu kişiden sık çıkıyorsun.',
  'Mostly popular fare with some variety sprinkled in.': 'Çoğunlukla popüler filmler, araya serpilmiş biraz çeşitlilik.',
  'You stick to well-known, widely accessible films.': 'Bilinen, herkesin kolayca bulduğu filmleri seviyorsun.',
  'You love big-budget hits and popular entertainment.': 'Büyük bütçeli, popüler filmleri seviyorsun.',
};

/** 1990’ların, 2000’lerin, 2010’ların, 1960’ların, 1980’lerin … */
function decadeSuffix(year: number): string {
  const tens = Math.floor((year % 100) / 10);
  return [0, 2, 5, 7, 8].includes(tens) ? '’lerin' : '’ların';
}

export function resultsCopy(locale: Locale): ResultsCopy {
  return locale === 'tr' ? tr : en;
}

/** English when there is no provider (isolated tests and previews). */
export function useResultsCopy(): ResultsCopy {
  return resultsCopy(useOptionalI18n()?.locale ?? 'en');
}

const GENRES_TR: Record<string, string> = {
  Action: 'Aksiyon', Adventure: 'Macera', Animation: 'Animasyon', Comedy: 'Komedi', Crime: 'Suç', Documentary: 'Belgesel',
  Drama: 'Dram', Family: 'Aile', Fantasy: 'Fantastik', History: 'Tarih', Horror: 'Korku', Music: 'Müzik', Mystery: 'Gizem',
  Romance: 'Romantik', 'Science Fiction': 'Bilim kurgu', Thriller: 'Gerilim', War: 'Savaş', Western: 'Western', 'TV Movie': 'TV filmi',
};

export function genreName(locale: Locale, genre: string): string {
  return locale === 'tr' ? GENRES_TR[genre] ?? genre : genre;
}

/** Language name from an ISO code, in the page's language ("Japanese", "Japonca"). */
export function languageName(locale: Locale, code: string): string {
  try {
    const name = new Intl.DisplayNames([locale], { type: 'language' }).of(code);
    if (name && name !== code) return name;
  } catch {
    // Not a language code: show it as it is.
  }
  return code.toUpperCase();
}
