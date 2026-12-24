import type { Locale } from '@/i18n/locales'

export function storyPlural(locale: Locale, count: number, one: string, other: string): string {
  return new Intl.PluralRules(locale).select(count) === 'one' ? one : other
}

export function storyDecimal(locale: Locale, value: number): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value)
}

const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const TR_MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
const EN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const TR_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']

export type StoryCopy = {
  month: (index: number) => string
  shortMonth: (index: number) => string
  introEmpty: string
  introCounted: (count: number) => string
  tap: string
  films: (count: number) => string
  logs: (count: number) => string
  rewatches: (count: number) => string
  madeIn: (year: number) => string
  hours: (hours: number, days: number, leftover: number) => string
  firstLast: string
  firstLastFive: string
  firstLastPlain: string
  again: string
  rewatchesTitle: string
  streak: string
  streakDays: string
  quiet: (month: string, count: number) => string
  longest: string
  minutes: string
  hearts: string
  noHearts: string
  heartsTitle: string
  noHeartsTitle: string
  rating: string
  average: string
  noRating: string
  ratedLine: (count: number) => string
  noFives: string
  unratedYear: string
  perfect: string
  timesFive: string
  averageLine: (count: number, average: string) => string
  rhythm: string
  filmsWord: (count: number) => string
  reviews: string
  reviewMeta: (words: string, chars: number, pct: number) => string
  topWord: string
  times: (count: number) => string
  timesWord: string
  noneYet: string
  yourLine: string
  noLine: string
  actor: string
  noCast: string
  directors: string
  filmWord: string
  inAWeek: (label: string) => string
  repeat: string
  club: string
  clubTitle: string
  clubNext: (next: number, remaining: number) => string
  clubPace: (days: number, perDay: number) => string
  clubDone: (count: number, year: number) => string
  shareWord: string
  shareReviews: (count: number) => string
  shareHours: (count: number) => string
  saveCards: string
  preparingTitle: string
  preparingBody: string
  emptyTitle: string
  emptyBody: string
  privateTitle: string
  privateBody: string
  undatedTitle: string
  undatedBody: string
  tinyTitle: (logs: number) => string
  tinyBody: string
  partialTitle: string
  partialBody: string
  noRatingsTitle: string
  noRatingsBody: string
  noReviewsTitle: string
  noReviewsBody: string
  shareImage: string
  shareImageBusy: string
  downloadPng: string
  shareLink: string
  shared: string
  downloaded: string
  exportFailed: string
  themes: string
  designs: string
  pause: string
  previous: string
  next: string
  play: string
  dayFilms: string
  hoursScreen: string
  youtube: string
}

export function storyCopy(locale: Locale): StoryCopy {
  if (locale === 'en') {
    return {
      month: (index) => EN_MONTHS[index - 1] || '',
      shortMonth: (index) => EN_SHORT[index - 1] || '',
      introEmpty: 'Nothing logged this year.',
      introCounted: (count) => `${storyPlural('en', count, 'log', 'logs')}, counted and lined up.`,
      tap: 'tap →',
      films: (count) => storyPlural('en', count, 'different film', 'different films'),
      logs: (count) => storyPlural('en', count, 'log', 'logs'),
      rewatches: (count) => storyPlural('en', count, 'rewatch', 'rewatches'),
      madeIn: (year) => `${year} releases`,
      hours: (hours, days, leftover) => `At least ${hours} ${storyPlural('en', hours, 'hour', 'hours')}. That’s ${days} ${storyPlural('en', days, 'day', 'days')} and ${leftover} ${storyPlural('en', leftover, 'hour', 'hours')}.`,
      firstLast: 'First and last',
      firstLastFive: 'You opened the year',
      firstLastPlain: 'Your first and last',
      again: 'rewatch',
      rewatchesTitle: 'rewatches',
      streak: 'Streak',
      streakDays: 'days in a row',
      quiet: (month, count) => `Quietest month ${month}: ${count}.`,
      longest: 'Longest',
      minutes: 'minutes',
      hearts: 'Hearts',
      noHearts: 'This diary has no like data.',
      heartsTitle: 'hearts',
      noHeartsTitle: 'no hearts',
      rating: 'Rating',
      average: 'average',
      noRating: 'no rating',
      ratedLine: (count) => `${count} ${storyPlural('en', count, 'rated film', 'rated films')}.`,
      noFives: 'No five stars.',
      unratedYear: 'Nothing was rated.',
      perfect: 'Top marks',
      timesFive: 'times you gave 5',
      averageLine: (count, average) => `Average ${average} across ${count} ${storyPlural('en', count, 'rated film', 'rated films')}.`,
      rhythm: 'The year’s rhythm',
      filmsWord: (count) => storyPlural('en', count, 'film', 'films'),
      reviews: 'Your reviews',
      reviewMeta: (words, chars, pct) => `${words} words · ${chars} characters on average · ${pct}% Turkish`,
      topWord: 'The word you wrote most',
      times: (count) => `${count} times.`,
      timesWord: 'times',
      noneYet: 'Not yet.',
      yourLine: 'Your line',
      noLine: 'No short line this year.',
      actor: 'Most-watched actor',
      noCast: 'This export has no cast list.',
      directors: 'Directors',
      filmWord: 'films.',
      inAWeek: (label) => `${label} in one week.`,
      repeat: 'rewatch',
      club: 'Your club',
      clubTitle: 'club',
      clubNext: (next, remaining) => `${remaining} ${storyPlural('en', remaining, 'film', 'films')} to the ${next} club.`,
      clubPace: (days, perDay) => `${days} ${storyPlural('en', days, 'day', 'days')} until December 31. ${storyDecimal('en', perDay)} ${storyPlural('en', perDay, 'film', 'films')} a day.`,
      clubDone: (count, year) => `${count} ${storyPlural('en', count, 'film', 'films')} in ${year}. That’s where you landed.`,
      shareWord: 'favorite word',
      shareReviews: (count) => storyPlural('en', count, 'review', 'reviews'),
      shareHours: (count) => storyPlural('en', count, 'hour', 'hours'),
      saveCards: 'Save every card',
      preparingTitle: 'Your Wrapped is being prepared.',
      preparingBody: 'This year’s diary isn’t ready yet. The story will open here when it is.',
      emptyTitle: 'A quiet year.',
      emptyBody: 'No 2026 films in the diary. The story starts when one lands.',
      privateTitle: 'We couldn’t open this diary.',
      privateBody: 'It’s private, missing, or not prepared. Upload a ZIP and the year stays with you.',
      undatedTitle: 'Films, but no diary.',
      undatedBody: 'The logs have no dates. Date them and the year lines up here.',
      tinyTitle: (logs) => (logs === 1 ? 'One log.' : `${logs} logs.`),
      tinyBody: 'Films logged without a date don’t appear here. Upload a ZIP to see the full year.',
      partialTitle: 'Part of the year.',
      partialBody: 'The feed stopped early. These cards are the logs we could read. A ZIP brings the rest.',
      noRatingsTitle: 'No stars.',
      noRatingsBody: 'Nothing was rated. The films are still here.',
      noReviewsTitle: 'No writing.',
      noReviewsBody: 'No reviews this year. The cards are built from the films.',
      shareImage: 'Share image',
      shareImageBusy: 'Preparing',
      downloadPng: 'Download PNG',
      shareLink: 'Share the story',
      shared: 'Shared',
      downloaded: 'Downloaded',
      exportFailed: 'Couldn’t make the image',
      themes: 'Card theme',
      designs: 'Card design',
      pause: 'Pause',
      previous: 'Previous card',
      next: 'Next card',
      play: 'Play',
      dayFilms: 'films in one day',
      hoursScreen: 'hours on screen',
      youtube: 'reviews with a YouTube link',
    }
  }
  return {
    month: (index) => TR_MONTHS[index - 1] || '',
    shortMonth: (index) => TR_SHORT[index - 1] || '',
    introEmpty: 'Bu yıl günlükte film yok.',
    introCounted: (count) => `${storyPlural('tr', count, 'kayıt', 'kayıt')}, sayıldı ve sıralandı.`,
    tap: 'dokun →',
    films: () => 'farklı film',
    logs: (count) => storyPlural('tr', count, 'kayıt', 'kayıt'),
    rewatches: (count) => storyPlural('tr', count, 'tekrar', 'tekrar'),
    madeIn: (year) => `${year} yapımı`,
    hours: (hours, days, leftover) => `En az ${hours} saat film. Yani ${days} gün ${leftover} saat.`,
    firstLast: 'İlk ve son',
    firstLastFive: 'Yıla 5 yıldızla',
    firstLastPlain: 'İlk ve son',
    again: 'tekrar',
    rewatchesTitle: 'yeniden izleme',
    streak: 'Seri',
    streakDays: 'gün üst üste',
    quiet: (month, count) => `En sakin ay ${month}: ${count}.`,
    longest: 'En uzun',
    minutes: 'dakika',
    hearts: 'Kalpler',
    noHearts: 'Bu günlükte kalp bilgisi yok.',
    heartsTitle: 'kalp',
    noHeartsTitle: 'kalp yok',
    rating: 'Puan',
    average: 'ortalama',
    noRating: 'puan yok',
    ratedLine: (count) => `${count} filme puan verdin.`,
    noFives: '5 yıldız yok.',
    unratedYear: 'Bu yıl hiç puan vermemişsin.',
    perfect: 'Tam puan',
    timesFive: 'kez 5 yıldız',
    averageLine: (count, average) => `Puan verdiğin ${count} filmde ortalaman ${average}.`,
    rhythm: 'Yılın ritmi',
    filmsWord: (count) => storyPlural('tr', count, 'film', 'film'),
    reviews: 'İncelemelerin',
    reviewMeta: (words, chars, pct) => `${words} kelime · ortalama ${chars} karakter · %${pct} Türkçe`,
    topWord: 'En çok yazdığın kelime',
    times: (count) => `${count} kez.`,
    timesWord: 'kez',
    noneYet: 'Henüz yok.',
    yourLine: 'Senin cümlen',
    noLine: 'Bu yıl kısa bir cümle yok.',
    actor: 'En çok izlediğin oyuncu',
    noCast: 'Bu dışa aktarımda oyuncu listesi yok.',
    directors: 'Yönetmenler',
    filmWord: 'film.',
    inAWeek: (label) => `${label} tek haftada.`,
    repeat: 'tekrar',
    club: 'Kulübün',
    clubTitle: 'kulübü',
    clubNext: (next, remaining) => `${next} kulübüne ${remaining} film kaldı.`,
    clubPace: (days, perDay) => `31 Aralık’a ${days} gün var. Günde ${storyDecimal('tr', perDay)} ${storyPlural('tr', perDay, 'film', 'film')}.`,
    clubDone: (count, year) => `${year} yılını ${count} filmle kapattın.`,
    shareWord: 'en sevdiğin kelime',
    shareReviews: (count) => storyPlural('tr', count, 'inceleme', 'inceleme'),
    shareHours: (count) => storyPlural('tr', count, 'saat', 'saat'),
    saveCards: 'Tüm kartları kaydet',
    preparingTitle: 'Özetin hazırlanıyor.',
    preparingBody: 'Bu yılın günlüğü henüz hazır değil. Hazır olunca hikâye burada açılır.',
    emptyTitle: 'Sessiz bir yıl.',
    emptyBody: 'Günlükte 2026 filmi yok. Bir kayıt düştüğünde hikâye burada başlar.',
    privateTitle: 'Bu günlüğü açamadık.',
    privateBody: 'Hesap gizli olabilir, silinmiş olabilir ya da günlük henüz hazır değil. ZIP yüklersen yılını yine görebilirsin.',
    undatedTitle: 'Filmler var, günlük yok.',
    undatedBody: 'Kayıtlarında tarih yok. Tarih ekleyince yılın burada sıralanır.',
    tinyTitle: (logs) => (logs === 1 ? 'Tek kayıt.' : `${logs} kayıt.`),
    tinyBody: 'Tarihsiz kaydettiğin filmler burada görünmez. ZIP yüklersen bütün yıl gelir.',
    partialTitle: 'Bu, yılın bir parçası.',
    partialBody: 'Günlüğün tamamı okunamadı. Bu kartlar okuyabildiğimiz kayıtlardan. ZIP yüklersen gerisi de gelir.',
    noRatingsTitle: 'Yıldız yok.',
    noRatingsBody: 'Bu yıl hiç puan vermemişsin. Filmler yine burada.',
    noReviewsTitle: 'Yazı yok.',
    noReviewsBody: 'Bu yıl inceleme yok. Kartlar filmlerinden hazırlandı.',
    shareImage: 'Görseli paylaş',
    shareImageBusy: 'Hazırlanıyor',
    downloadPng: 'PNG indir',
    shareLink: 'Hikâyeyi paylaş',
    shared: 'Paylaşıldı',
    downloaded: 'İndirildi',
    exportFailed: 'Görsel hazırlanamadı',
    themes: 'Kart teması',
    designs: 'Kart tasarımı',
    pause: 'Duraklat',
    previous: 'Önceki kart',
    next: 'Sonraki kart',
    play: 'Oynat',
    dayFilms: 'film tek günde',
    hoursScreen: 'saat ekran',
    youtube: 'incelemede YouTube linki',
  }
}

export function statusCopy(locale: Locale, status: string, logs: number): { kicker: string, title: string, body: string } | null {
  const copy = storyCopy(locale)
  switch (status) {
    case 'preparing':
      return { kicker: '2026', title: copy.preparingTitle, body: copy.preparingBody }
    case 'empty_year':
      return { kicker: '2026', title: copy.emptyTitle, body: copy.emptyBody }
    case 'private_or_missing':
      return { kicker: locale === 'en' ? 'Diary' : 'Günlük', title: copy.privateTitle, body: copy.privateBody }
    case 'diary_not_used':
      return { kicker: locale === 'en' ? 'Diary' : 'Günlük', title: copy.undatedTitle, body: copy.undatedBody }
    case 'tiny':
      return { kicker: locale === 'en' ? 'Short year' : 'Kısa yıl', title: copy.tinyTitle(logs), body: copy.tinyBody }
    case 'partial':
      return { kicker: locale === 'en' ? 'Partial' : 'Eksik yıl', title: copy.partialTitle, body: copy.partialBody }
    case 'no_ratings':
      return { kicker: locale === 'en' ? 'Rating' : 'Puan', title: copy.noRatingsTitle, body: copy.noRatingsBody }
    case 'no_reviews':
      return { kicker: locale === 'en' ? 'Reviews' : 'İnceleme', title: copy.noReviewsTitle, body: copy.noReviewsBody }
    default:
      return null
  }
}
