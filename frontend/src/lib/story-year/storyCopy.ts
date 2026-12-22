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
  welcome: string
  introSummary: (logs: number, films: number, average: string | null) => string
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
  pause: string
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
      welcome: 'Welcome to your Wrapped',
      introSummary: (logs, films, average) => {
        const bits = [
          `${logs} ${storyPlural('en', logs, 'log', 'logs')}`,
          `${films} ${storyPlural('en', films, 'film', 'films')}`,
        ]
        if (average) bits.push(`${average} average`)
        return bits.join(' · ')
      },
      tap: 'tap →',
      films: (count) => storyPlural('en', count, 'different film', 'different films'),
      logs: (count) => storyPlural('en', count, 'log', 'logs'),
      rewatches: (count) => storyPlural('en', count, 'rewatch', 'rewatches'),
      madeIn: (year) => `${year} releases`,
      hours: (hours, days, leftover) => `At least ${hours} hours. That’s ${days} days and ${leftover} hours.`,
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
      clubNext: (next, remaining) => `${remaining} films to the ${next} club.`,
      clubPace: (days, perDay) => `${days} days until 31 December. ${storyDecimal('en', perDay)} ${storyPlural('en', perDay, 'film', 'films')} a day.`,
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
      tinyBody: 'Films logged without a date don’t appear here. A ZIP brings the full year.',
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
      pause: 'Pause',
      play: 'Play',
      dayFilms: 'films in one day',
      hoursScreen: 'hours on screen',
      youtube: 'reviews with a YouTube link',
    }
  }
  return {
    month: (index) => TR_MONTHS[index - 1] || '',
    shortMonth: (index) => TR_SHORT[index - 1] || '',
    introEmpty: 'Bu yıl günlüğe film düşmemiş.',
    welcome: 'Wrapped’ine hoş geldin',
    introSummary: (logs, films, average) => {
      const bits = [`${logs} kayıt`, `${films} film`]
      if (average) bits.push(`${average} ortalama`)
      return bits.join(' · ')
    },
    tap: 'dokun →',
    films: () => 'farklı film',
    logs: (count) => storyPlural('tr', count, 'kayıt', 'kayıt'),
    rewatches: (count) => storyPlural('tr', count, 'tekrar', 'tekrar'),
    madeIn: (year) => `${year} yapımı`,
    hours: (hours, days, leftover) => `En az ${hours} saat ekran. Yani ${days} gün ${leftover} saat.`,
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
    ratedLine: (count) => `${count} puanlı film.`,
    noFives: '5 yıldız yok.',
    unratedYear: 'Bu yıl puanlanmamış.',
    perfect: 'Tam puan',
    timesFive: 'kez 5 yıldız',
    averageLine: (count, average) => `${count} puanlı filmde ortalaman ${average}.`,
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
    shareWord: 'en sevdiğin kelime',
    shareReviews: (count) => storyPlural('tr', count, 'inceleme', 'inceleme'),
    shareHours: (count) => storyPlural('tr', count, 'saat', 'saat'),
    saveCards: 'Tüm kartları kaydet',
    preparingTitle: 'Wrapped hazırlanıyor.',
    preparingBody: 'Bu yılın günlüğü henüz hazır değil. Hazır olunca hikâye burada açılır.',
    emptyTitle: 'Bu yıl sessiz.',
    emptyBody: 'Günlükte 2026 filmi yok. Bir kayıt düştüğünde hikâye burada başlar.',
    privateTitle: 'Bu günlüğü açamadık.',
    privateBody: 'Hesap gizli, yok, ya da hazır bir 2026 günlüğü durmuyor. ZIP yükle, yıl sende kalsın.',
    undatedTitle: 'Filmler var, günlük yok.',
    undatedBody: 'İzlemeler tarihsiz duruyor. Günlüğe tarih koyunca yılın sırası burada çıkar.',
    tinyTitle: (logs) => (logs === 1 ? 'Tek kayıt.' : `${logs} kayıt.`),
    tinyBody: 'Tarih koymadan tuttuğun filmler bu sayfada görünmez. ZIP, tam yılı getirir.',
    partialTitle: 'Bu, yılın bir parçası.',
    partialBody: 'Akış kesildi ya da liste RSS ile sınırlı. Kartlar okunan kayıtlar. ZIP tam günlüğü getirir.',
    noRatingsTitle: 'Yıldız yok.',
    noRatingsBody: 'Bu yıl puanlanmamış. Filmler yine de duruyor.',
    noReviewsTitle: 'Yazı yok.',
    noReviewsBody: 'İnceleme düşmemiş. Kartlar filmlerden kuruldu.',
    shareImage: 'Görseli paylaş',
    shareImageBusy: 'Hazırlanıyor',
    downloadPng: 'PNG indir',
    shareLink: 'Hikâyeyi paylaş',
    shared: 'Paylaşıldı',
    downloaded: 'İndirildi',
    exportFailed: 'Görsel hazırlanamadı',
    themes: 'Kart teması',
    pause: 'Duraklat',
    play: 'Oynat',
    dayFilms: 'film tek günde',
    hoursScreen: 'saat ekran',
    youtube: 'incelemede youtube linki',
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
