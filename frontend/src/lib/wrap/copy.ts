import type { PersonaId } from '@/lib/wrap-moments/moments'

import { WRAP_TAGS, type WrapLocale } from './locale'

/** before, accent, after. The accent is the one number or word the line is about. */
export type Accent = [string, string, string]

export type WrapCopy = {
  cover: string
  watches: string
  percentile: (pct: string, people: string) => Accent
  oneByOne: string
  days: (days: string) => string
  hours: string
  hoursLine: (days: string) => Accent
  hoursShort: string
  onlyKicker: string
  onlyLine: (count: string, people: string) => Accent
  fiveKicker: string
  fiveMany: (count: string) => string
  fiveOne: string
  fiveTwo: string
  fiveFew: string
  fiveAll: string
  actorKicker: string
  directorKicker: string
  noRating: string
  personNone: (count: string) => string
  personBest: (count: string, rating: string) => string
  personOne: string
  personTwo: string
  you: string
  people: (count: string) => string
  lovedLine: string
  missedLine: string
  middleKicker: string
  middleLine: string
  decade: (year: number) => string
  sharedKicker: string
  sharedLine: (count: string) => Accent
  firstFilm: string
  lastFilm: string
  between: (count: string) => string
  endsKicker: string
  endsTitle: string
  endsTitleEm: string
  streakDays: string
  rhythmKicker: string
  quietMonth: (month: string, count: number) => string
  peakMonth: (month: string, count: number) => string
  month: (index: number) => string
  shortMonth: (index: number) => string
  longest: string
  minutes: string
  heartsKicker: string
  heartsUnit: string
  noHearts: string
  genreKicker: string
  genreShare: (count: number, pct: number) => string
  reviewsKicker: string
  reviewMeta: (words: string, chars: string, pct: number) => string
  topWord: string
  times: (count: number) => string
  noneYet: string
  yourLine: string
  noLine: string
  spotlightKicker: (name: string) => string
  twinKicker: string
  twinShared: (count: number) => string
  twinFollow: string
  twinCore: string
  twinWildcard: string
  twinGift: string
  twinGiftLine: (rating: number) => string
  twinYou: string
  twinThem: string
  twinOptOut: string
  personaKicker: (user: string) => string
  because: string
  personas: Record<PersonaId, { name: string, line: string }>
  facts: {
    films: string
    middleYear: string
    newReleases: string
    rewatches: string
    busiestDay: string
    streakDays: string
    topDirector: (name: string) => string
    average: string
    reviews: string
  }
  guessKicker: string
  askMonth: string
  askDirector: string
  right: string
  wrong: string
  answer: (label: string) => string
  skip: string
  filmsWord: string
  status: {
    preparing: { kicker: string, title: string, body: string }
    empty: { kicker: string, title: string, body: string }
    private: { kicker: string, title: string, body: string }
    undated: { kicker: string, title: string, body: string }
    tiny: (logs: number) => { kicker: string, title: string, body: string }
    partial: { kicker: string, title: string, body: string }
    noRatings: { kicker: string, title: string, body: string }
    noReviews: { kicker: string, title: string, body: string }
  }
  ui: {
    shareImage: string
    shareImageBusy: string
    downloadPng: string
    shareLink: string
    shared: string
    downloaded: string
    exportFailed: string
    pause: string
    play: string
    previous: string
    next: string
    zipCta: string
    prepareCta: string
  }
}

const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const EN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const TR_MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
const TR_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
const ES_MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const ES_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const PT_MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const PT_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const ID_MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const ID_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const FR_MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const FR_SHORT = ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc']
const ZH_MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
const ZH_SHORT = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

const EN: WrapCopy = {
  cover: 'Everything you watched, in order.',
  watches: 'watches',
  percentile: (pct, people) => ['You watched more than ', `${pct}%`, ` of ${people} people.`],
  oneByOne: 'one by one',
  days: (days) => `On ${days} different days.`,
  hours: 'hours',
  hoursLine: (days) => ['That is ', `${days} days`, ' non-stop.'],
  hoursShort: 'Less than a day.',
  onlyKicker: 'only you',
  onlyLine: (count, people) => [`None of ${people} people watched these `, count, ' films.'],
  fiveKicker: 'five stars',
  fiveMany: (count) => `You gave 5 stars to ${count} films. 12 fit here. Be pickier.`,
  fiveOne: 'You gave 5 stars to one film.',
  fiveTwo: 'You gave 5 stars to two films.',
  fiveFew: 'Hard to impress.',
  fiveAll: 'All five stars.',
  actorKicker: 'your actor',
  directorKicker: 'your director',
  noRating: 'no rating',
  personNone: (count) => `${count} films. You rated none.`,
  personBest: (count, rating) => `${count} films. Your best rating: ${rating}/5.`,
  personOne: 'You have only seen one of their films.',
  personTwo: 'You have only seen two of their films.',
  you: 'you',
  people: (count) => `${count} people`,
  lovedLine: 'Tastemaker.',
  missedLine: 'Did not land for you.',
  middleKicker: 'your middle year',
  middleLine: 'Half are older, half are newer.',
  decade: (year) => `${String(year).slice(2)}s`,
  sharedKicker: 'films in common',
  sharedLine: (count) => ['Someone else watched these ', count, ' films too.'],
  firstFilm: 'first film',
  lastFilm: 'latest film',
  between: (count) => `The ${count} in between counted too.`,
  endsKicker: 'First and latest',
  endsTitle: 'Your first and last',
  endsTitleEm: 'films',
  streakDays: 'days in a row',
  rhythmKicker: 'your months',
  quietMonth: (month, count) => `Quietest month ${month}: ${count}.`,
  peakMonth: (month, count) => `${month}: ${count} films.`,
  month: (index) => EN_MONTHS[index - 1] || '',
  shortMonth: (index) => EN_SHORT[index - 1] || '',
  longest: 'Longest',
  minutes: 'minutes',
  heartsKicker: 'hearts',
  heartsUnit: 'hearts',
  noHearts: 'This diary has no like data.',
  genreKicker: 'You kept coming back to',
  genreShare: (count, pct) => `${count} ${count === 1 ? 'film' : 'films'}, ${pct}% of everything you watched.`,
  reviewsKicker: 'Your reviews',
  reviewMeta: (words, chars, pct) => `${words} words · ${chars} characters on average · ${pct}% Turkish`,
  topWord: 'The word you wrote most',
  times: (count) => `${count} times.`,
  noneYet: 'Not yet.',
  yourLine: 'Your line',
  noLine: 'No short line this year.',
  spotlightKicker: (name) => `How many times did you watch ${name} this year?`,
  twinKicker: 'Film Twin',
  twinShared: (count) => (count === 1 ? '1 shared film' : `${count} shared films`),
  twinFollow: 'Follow on Letterboxd',
  twinCore: 'Core',
  twinWildcard: 'Wildcard',
  twinGift: 'Gift film',
  twinGiftLine: (rating) => `They gave it ${rating}★ — you haven't logged it yet`,
  twinYou: 'You',
  twinThem: 'Them',
  twinOptOut: 'Opt out of Film Twin',
  personaKicker: (user) => `@${user}, you are`,
  because: 'Here’s why',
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
  },
  facts: {
    films: 'different films',
    middleYear: 'the middle of your films',
    newReleases: 'new releases',
    rewatches: 'rewatches',
    busiestDay: 'films in one day',
    streakDays: 'days in a row',
    topDirector: (name) => `films by ${name}`,
    average: 'average rating',
    reviews: 'reviews written',
  },
  guessKicker: 'Guess first',
  askMonth: 'Which month did you watch the most films?',
  askDirector: 'Whose films did you watch most?',
  right: 'You know yourself.',
  wrong: 'Not this time.',
  answer: (label) => `It was ${label}.`,
  skip: 'Skip',
  filmsWord: 'different films',
  status: {
    preparing: { kicker: '2026', title: 'Your Wrapped is being prepared.', body: 'This year’s diary isn’t ready yet. The story will open here when it is.' },
    empty: { kicker: '2026', title: 'A quiet year.', body: 'No 2026 films in the diary. The story starts when one lands.' },
    private: { kicker: 'Diary', title: 'We couldn’t open this diary.', body: 'It’s private, missing, or not prepared. Upload a ZIP and the year stays with you.' },
    undated: { kicker: 'Diary', title: 'Films, but no diary.', body: 'The logs have no dates. Date them and the year lines up here.' },
    tiny: (logs) => ({ kicker: 'Short year', title: logs === 1 ? 'One log.' : `${logs} logs.`, body: 'Films logged without a date don’t appear here. Upload a ZIP to see the full year.' }),
    partial: { kicker: 'Partial', title: 'Part of the year.', body: 'The feed stopped early. These cards are the logs we could read. A ZIP brings the rest.' },
    noRatings: { kicker: 'Rating', title: 'No stars.', body: 'Nothing was rated. The films are still here.' },
    noReviews: { kicker: 'Reviews', title: 'No writing.', body: 'No reviews this year. The cards are built from the films.' },
  },
  ui: {
    shareImage: 'Share image',
    shareImageBusy: 'Preparing',
    downloadPng: 'Download PNG',
    shareLink: 'Share the story',
    shared: 'Shared',
    downloaded: 'Downloaded',
    exportFailed: 'Couldn’t make the image',
    zipCta: 'Upload a ZIP instead',
    prepareCta: 'Get my wrap',
    pause: 'Pause',
    play: 'Play',
    previous: 'Previous card',
    next: 'Next card',
  },
}

const TR: WrapCopy = {
  cover: 'Bu yıl izlediklerin, sırasıyla.',
  watches: 'izleme',
  percentile: (pct, people) => [`${people} kişiyle kıyasla senden az izleyen: `, `%${pct}`, ''],
  oneByOne: 'tek tek',
  days: (days) => `${days} ayrı günde.`,
  hours: 'saat',
  hoursLine: (days) => ['Kesintisiz ', `${days} gün`, ' eder.'],
  hoursShort: 'Bir günden az.',
  onlyKicker: 'sadece sende',
  onlyLine: (count, people) => ['Bu ', count, ` filmi ${people} kişiden kimse izlememiş.`],
  fiveKicker: 'beş yıldız',
  fiveMany: (count) => `${count} filme 5 yıldız vermişsin. Buraya 12’si sığdı. Biraz seçici ol.`,
  fiveOne: 'Zaten tek filme 5 yıldız vermişsin.',
  fiveTwo: 'İki filme 5 yıldız vermişsin zaten.',
  fiveFew: 'Zor beğeniyorsun.',
  fiveAll: 'Hepsi 5 yıldız.',
  actorKicker: 'oyuncun',
  directorKicker: 'yönetmenin',
  noRating: 'puan yok',
  personNone: (count) => `${count} film. Hiçbirine puan vermemişsin.`,
  personBest: (count, rating) => `${count} film. En yüksek puanın: ${rating}/5.`,
  personOne: 'Zaten tek filmini izlemişsin.',
  personTwo: 'İki filmini izlemişsin zaten.',
  you: 'sen',
  people: (count) => `${count} kişi`,
  lovedLine: 'Kanaat önderi.',
  missedLine: 'Sana pek geçmemiş.',
  middleKicker: 'filmlerinin orta yılı',
  middleLine: 'Yarısı daha eski, yarısı daha yeni.',
  decade: (year) => `${String(year).slice(2)}’${({ '00': 'ler', '10': 'lar', '20': 'ler', '30': 'lar', '40': 'lar', '50': 'ler', '60': 'lar', '70': 'ler', '80': 'ler', '90': 'lar' } as Record<string, string>)[String(year).slice(2)] || 'ler'}`,
  sharedKicker: 'ortak film',
  sharedLine: (count) => ['Bu ', count, ' filmi başka biri daha izlemiş.'],
  firstFilm: 'ilk film',
  lastFilm: 'son film',
  between: (count) => `Aradaki ${count} film de sayıldı.`,
  endsKicker: 'İlk ve son',
  endsTitle: 'Baştan sona',
  endsTitleEm: 'filmlerin',
  streakDays: 'gün üst üste',
  rhythmKicker: 'ayların',
  quietMonth: (month, count) => `En sakin ay ${month}: ${count}.`,
  peakMonth: (month, count) => `${month}: ${count} film.`,
  month: (index) => TR_MONTHS[index - 1] || '',
  shortMonth: (index) => TR_SHORT[index - 1] || '',
  longest: 'En uzun',
  minutes: 'dakika',
  heartsKicker: 'kalpler',
  heartsUnit: 'kalp',
  noHearts: 'Bu günlükte kalp bilgisi yok.',
  genreKicker: 'Dönüp dolaşıp geldiğin tür',
  genreShare: (count, pct) => `${count} film. İzlediklerinin %${pct} kadarı.`,
  reviewsKicker: 'İncelemelerin',
  reviewMeta: (words, chars, pct) => `${words} kelime · ortalama ${chars} karakter · %${pct} Türkçe`,
  topWord: 'En çok yazdığın kelime',
  times: (count) => `${count} kez.`,
  noneYet: 'Henüz yok.',
  yourLine: 'Senin cümlen',
  noLine: 'Bu yıl kısa bir cümle yok.',
  spotlightKicker: (name) => `Bu yıl kaç defa ${name} izledin?`,
  twinKicker: 'Film Twin',
  twinShared: (count) => `${count} ortak film`,
  twinFollow: "Letterboxd'da takip et",
  twinCore: 'Çekirdek',
  twinWildcard: 'Joker',
  twinGift: 'Hediye film',
  twinGiftLine: (rating) => `O ${rating}★ verdi — sen henüz kaydetmedin`,
  twinYou: 'Sen',
  twinThem: 'O',
  twinOptOut: "Film Twin'den çık",
  personaKicker: (user) => `@${user}, sen`,
  because: 'Çünkü',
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
  facts: {
    films: 'farklı film',
    middleYear: 'filmlerinin orta noktası',
    newReleases: 'yeni film',
    rewatches: 'yeniden izleme',
    busiestDay: 'film, tek günde',
    streakDays: 'gün üst üste',
    topDirector: (name) => `${name} filmi`,
    average: 'ortalama puan',
    reviews: 'inceleme',
  },
  guessKicker: 'Önce sen tahmin et',
  askMonth: 'En çok filmi hangi ay izledin?',
  askDirector: 'En çok kimin filmlerini izledin?',
  right: 'Kendini iyi tanıyorsun.',
  wrong: 'Bu sefer olmadı.',
  answer: (label) => `Cevap: ${label}.`,
  skip: 'Geç',
  filmsWord: 'farklı film',
  status: {
    preparing: { kicker: '2026', title: 'Özetin hazırlanıyor.', body: 'Bu yılın günlüğü henüz hazır değil. Hazır olunca hikâye burada açılır.' },
    empty: { kicker: '2026', title: 'Sessiz bir yıl.', body: 'Günlükte 2026 filmi yok. Bir kayıt düştüğünde hikâye burada başlar.' },
    private: { kicker: 'Günlük', title: 'Bu günlüğü açamadık.', body: 'Hesap gizli olabilir, silinmiş olabilir ya da günlük henüz hazır değil. ZIP yüklersen yılını yine görebilirsin.' },
    undated: { kicker: 'Günlük', title: 'Filmler var, günlük yok.', body: 'Kayıtlarında tarih yok. Tarih ekleyince yılın burada sıralanır.' },
    tiny: (logs) => ({ kicker: 'Kısa yıl', title: logs === 1 ? 'Tek kayıt.' : `${logs} kayıt.`, body: 'Tarihsiz kaydettiğin filmler burada görünmez. ZIP yüklersen bütün yıl gelir.' }),
    partial: { kicker: 'Eksik yıl', title: 'Bu, yılın bir parçası.', body: 'Günlüğün tamamı okunamadı. Bu kartlar okuyabildiğimiz kayıtlardan. ZIP yüklersen gerisi de gelir.' },
    noRatings: { kicker: 'Puan', title: 'Yıldız yok.', body: 'Bu yıl hiç puan vermemişsin. Filmler yine burada.' },
    noReviews: { kicker: 'İnceleme', title: 'Yazı yok.', body: 'Bu yıl inceleme yok. Kartlar filmlerinden hazırlandı.' },
  },
  ui: {
    shareImage: 'Görseli paylaş',
    shareImageBusy: 'Hazırlanıyor',
    downloadPng: 'PNG indir',
    shareLink: 'Hikâyeyi paylaş',
    shared: 'Paylaşıldı',
    downloaded: 'İndirildi',
    exportFailed: 'Görsel hazırlanamadı',
    zipCta: 'Bunun yerine ZIP yükle',
    prepareCta: 'Özetimi al',
    pause: 'Duraklat',
    play: 'Oynat',
    previous: 'Önceki kart',
    next: 'Sonraki kart',
  },
}

const ES: WrapCopy = {
  cover: 'Todo lo que viste, en orden.',
  watches: 'visionados',
  percentile: (pct, people) => ['Viste más que el ', `${pct}%`, ` de ${people} personas.`],
  oneByOne: 'una por una',
  days: (days) => `En ${days} días distintos.`,
  hours: 'horas',
  hoursLine: (days) => ['Son ', `${days} días`, ' sin parar.'],
  hoursShort: 'Menos de un día.',
  onlyKicker: 'solo tú',
  onlyLine: (count, people) => [`Nadie entre ${people} personas vio estas `, count, ' películas.'],
  fiveKicker: 'cinco estrellas',
  fiveMany: (count) => `Diste 5 estrellas a ${count} películas. Aquí caben 12. Sé más exigente.`,
  fiveOne: 'Le diste 5 estrellas a una película.',
  fiveTwo: 'Le diste 5 estrellas a dos películas.',
  fiveFew: 'Difícil de convencer.',
  fiveAll: 'Todas con cinco estrellas.',
  actorKicker: 'tu intérprete',
  directorKicker: 'tu director',
  noRating: 'sin nota',
  personNone: (count) => `${count} películas. No puntuaste ninguna.`,
  personBest: (count, rating) => `${count} películas. Tu mejor nota: ${rating}/5.`,
  personOne: 'Solo has visto una de sus películas.',
  personTwo: 'Solo has visto dos de sus películas.',
  you: 'tú',
  people: (count) => `${count} personas`,
  lovedLine: 'Referente.',
  missedLine: 'No te convenció.',
  middleKicker: 'tu año central',
  middleLine: 'La mitad son anteriores, la mitad posteriores.',
  decade: (year) => `${String(year).slice(2)}s`,
  sharedKicker: 'en común',
  sharedLine: (count) => ['Otra persona también vio estas ', count, ' películas.'],
  firstFilm: 'primera película',
  lastFilm: 'última película',
  between: (count) => `Las ${count} de en medio también contaron.`,
  endsKicker: 'Primera y última',
  endsTitle: 'Tu primera y última',
  endsTitleEm: 'película',
  streakDays: 'días seguidos',
  rhythmKicker: 'tus meses',
  quietMonth: (month, count) => `Mes más tranquilo, ${month}: ${count}.`,
  peakMonth: (month, count) => `${month}: ${count} películas.`,
  month: (index) => ES_MONTHS[index - 1] || '',
  shortMonth: (index) => ES_SHORT[index - 1] || '',
  longest: 'La más larga',
  minutes: 'minutos',
  heartsKicker: 'corazones',
  heartsUnit: 'corazones',
  noHearts: 'Este diario no tiene datos de me gusta.',
  genreKicker: 'Volvías una y otra vez a',
  genreShare: (count, pct) => `${count} ${count === 1 ? 'película' : 'películas'}, el ${pct}% de todo lo que viste.`,
  reviewsKicker: 'Tus reseñas',
  reviewMeta: (words, chars, pct) => `${words} palabras · ${chars} caracteres de media · ${pct}% en turco`,
  topWord: 'La palabra que más escribiste',
  times: (count) => `${count} veces.`,
  noneYet: 'Todavía no.',
  yourLine: 'Tu frase',
  noLine: 'Este año no hay una frase corta.',
  spotlightKicker: (name) => `¿Cuántas veces viste a ${name} este año?`,
  twinKicker: 'Film Twin',
  twinShared: (count) => `${count} películas en común`,
  twinFollow: 'Seguir en Letterboxd',
  twinCore: 'Central',
  twinWildcard: 'Comodín',
  twinGift: 'Película regalo',
  twinGiftLine: (rating) => `Le dio ${rating}★ — tú aún no la has marcado`,
  twinYou: 'Tú',
  twinThem: 'Esa persona',
  twinOptOut: 'Salir de Film Twin',
  personaKicker: (user) => `@${user}, eres`,
  because: 'Porque',
  personas: {
    timeTraveller: { name: 'Viajero del tiempo', line: 'Los demás vieron lo que se estrenó. Tú fuiste a buscar lo que permanece.' },
    firstWeek: { name: 'El primero de la fila', line: 'Ya estabas en tu butaca mientras los demás leían sobre ella.' },
    comfort: { name: 'Fiel al sillón', line: 'No acabas con una película solo porque se haya terminado.' },
    marathoner: { name: 'Maratonista', line: '¿Otra más? Para ti eso nunca fue una pregunta.' },
    completionist: { name: 'Completista', line: 'No te gusta un director: te mudas con él.' },
    toughCrowd: { name: 'Exigente', line: 'Las películas tienen que ganarse tu nota. Por eso una buena nota tuya vale.' },
    easyCrush: { name: 'Romántico sin remedio', line: 'Entras queriendo amarla y casi siempre lo consigues.' },
    writer: { name: 'Crítico', line: 'Empiezan los créditos y ya estás escribiendo.' },
    regular: { name: 'Habitual', line: 'Día tras día, la misma butaca. El proyector ya te conoce.' },
    explorer: { name: 'Explorador', line: 'Ninguna costumbre te explica. Vas adonde hay una buena película.' },
  },
  facts: {
    films: 'películas distintas',
    middleYear: 'la mitad de tus películas',
    newReleases: 'estrenos del año',
    rewatches: 'repeticiones',
    busiestDay: 'películas en un día',
    streakDays: 'días seguidos',
    topDirector: (name) => `películas de ${name}`,
    average: 'nota media',
    reviews: 'reseñas escritas',
  },
  guessKicker: 'Adivina primero',
  askMonth: '¿En qué mes viste más películas?',
  askDirector: '¿De quién viste más películas?',
  right: 'Te conoces bien.',
  wrong: 'Esta vez no.',
  answer: (label) => `Era ${label}.`,
  skip: 'Saltar',
  filmsWord: 'películas distintas',
  status: {
    preparing: { kicker: '2026', title: 'Tu Wrapped se está preparando.', body: 'El diario de este año aún no está listo. La historia se abrirá aquí cuando lo esté.' },
    empty: { kicker: '2026', title: 'Un año tranquilo.', body: 'No hay películas de 2026 en el diario. La historia empieza cuando entra la primera.' },
    private: { kicker: 'Diario', title: 'No pudimos abrir este diario.', body: 'Es privado, no existe o no está preparado. Sube un ZIP y el año se queda contigo.' },
    undated: { kicker: 'Diario', title: 'Películas, pero sin diario.', body: 'Los registros no tienen fecha. Ponles fecha y el año se ordena aquí.' },
    tiny: (logs) => ({ kicker: 'Año corto', title: logs === 1 ? 'Un registro.' : `${logs} registros.`, body: 'Las películas sin fecha no aparecen aquí. Sube un ZIP para ver el año completo.' }),
    partial: { kicker: 'Parcial', title: 'Parte del año.', body: 'El diario se cortó antes. Estas tarjetas son lo que pudimos leer. Un ZIP trae el resto.' },
    noRatings: { kicker: 'Nota', title: 'Sin estrellas.', body: 'No puntuaste nada. Las películas siguen aquí.' },
    noReviews: { kicker: 'Reseñas', title: 'Sin textos.', body: 'No hay reseñas este año. Las tarjetas salen de las películas.' },
  },
  ui: {
    shareImage: 'Compartir imagen',
    shareImageBusy: 'Preparando',
    downloadPng: 'Descargar PNG',
    shareLink: 'Compartir la historia',
    shared: 'Compartido',
    downloaded: 'Descargado',
    exportFailed: 'No se pudo crear la imagen',
    zipCta: 'Sube un ZIP',
    prepareCta: 'Ver mi resumen',
    pause: 'Pausa',
    play: 'Reproducir',
    previous: 'Tarjeta anterior',
    next: 'Tarjeta siguiente',
  },
}

const PT: WrapCopy = {
  cover: 'Tudo o que você viu, em ordem.',
  watches: 'sessões',
  percentile: (pct, people) => ['Você viu mais que ', `${pct}%`, ` de ${people} pessoas.`],
  oneByOne: 'um por um',
  days: (days) => `Em ${days} dias diferentes.`,
  hours: 'horas',
  hoursLine: (days) => ['São ', `${days} dias`, ' sem parar.'],
  hoursShort: 'Menos de um dia.',
  onlyKicker: 'só você',
  onlyLine: (count, people) => [`Ninguém entre ${people} pessoas viu estes `, count, ' filmes.'],
  fiveKicker: 'cinco estrelas',
  fiveMany: (count) => `Você deu 5 estrelas a ${count} filmes. Couberam 12. Seja mais exigente.`,
  fiveOne: 'Você deu 5 estrelas a um filme.',
  fiveTwo: 'Você deu 5 estrelas a dois filmes.',
  fiveFew: 'Difícil de agradar.',
  fiveAll: 'Todos com cinco estrelas.',
  actorKicker: 'seu ator',
  directorKicker: 'sua direção',
  noRating: 'sem nota',
  personNone: (count) => `${count} filmes. Você não deu nota a nenhum.`,
  personBest: (count, rating) => `${count} filmes. Sua maior nota: ${rating}/5.`,
  personOne: 'Você só viu um filme dele.',
  personTwo: 'Você só viu dois filmes dele.',
  you: 'você',
  people: (count) => `${count} pessoas`,
  lovedLine: 'Formador de opinião.',
  missedLine: 'Não te pegou.',
  middleKicker: 'seu ano do meio',
  middleLine: 'Metade é mais antiga, metade mais nova.',
  decade: (year) => `${String(year).slice(2)}s`,
  sharedKicker: 'em comum',
  sharedLine: (count) => ['Outra pessoa também viu estes ', count, ' filmes.'],
  firstFilm: 'primeiro filme',
  lastFilm: 'último filme',
  between: (count) => `Os ${count} do meio também contaram.`,
  endsKicker: 'Primeiro e último',
  endsTitle: 'Seu primeiro e último',
  endsTitleEm: 'filme',
  streakDays: 'dias seguidos',
  rhythmKicker: 'seus meses',
  quietMonth: (month, count) => `Mês mais quieto, ${month}: ${count}.`,
  peakMonth: (month, count) => `${month}: ${count} filmes.`,
  month: (index) => PT_MONTHS[index - 1] || '',
  shortMonth: (index) => PT_SHORT[index - 1] || '',
  longest: 'Mais longo',
  minutes: 'minutos',
  heartsKicker: 'corações',
  heartsUnit: 'corações',
  noHearts: 'Este diário não tem dados de curtidas.',
  genreKicker: 'Você sempre voltava para',
  genreShare: (count, pct) => `${count} ${count === 1 ? 'filme' : 'filmes'}, ${pct}% de tudo o que você viu.`,
  reviewsKicker: 'Suas resenhas',
  reviewMeta: (words, chars, pct) => `${words} palavras · ${chars} caracteres em média · ${pct}% em turco`,
  topWord: 'A palavra que você mais escreveu',
  times: (count) => `${count} vezes.`,
  noneYet: 'Ainda não.',
  yourLine: 'Sua frase',
  noLine: 'Nenhuma frase curta este ano.',
  spotlightKicker: (name) => `Quantas vezes você viu ${name} este ano?`,
  twinKicker: 'Film Twin',
  twinShared: (count) => `${count} filmes em comum`,
  twinFollow: 'Seguir no Letterboxd',
  twinCore: 'Central',
  twinWildcard: 'Curinga',
  twinGift: 'Filme presente',
  twinGiftLine: (rating) => `Deu ${rating}★ — você ainda não registrou`,
  twinYou: 'Você',
  twinThem: 'A pessoa',
  twinOptOut: 'Sair do Film Twin',
  personaKicker: (user) => `@${user}, você é`,
  because: 'Porque',
  personas: {
    timeTraveller: { name: 'Viajante do tempo', line: 'Todo mundo viu o que estreou. Você foi atrás do que ficou.' },
    firstWeek: { name: 'O primeiro da fila', line: 'Você já estava na poltrona enquanto os outros liam sobre o filme.' },
    comfort: { name: 'Fiel ao sofá', line: 'Você não termina com um filme só porque ele acabou.' },
    marathoner: { name: 'Maratonista', line: 'Mais um? Para você isso nunca foi pergunta.' },
    completionist: { name: 'Completista', line: 'Você não gosta de um diretor. Você vai morar com ele.' },
    toughCrowd: { name: 'Difícil de agradar', line: 'Os filmes têm que merecer sua nota. Por isso uma nota boa sua vale.' },
    easyCrush: { name: 'Romântico incurável', line: 'Você entra querendo amar, e quase sempre ama.' },
    writer: { name: 'Crítico', line: 'Os créditos sobem e você já está escrevendo.' },
    regular: { name: 'Frequentador', line: 'Dia após dia, mesma poltrona. O projetor já te conhece.' },
    explorer: { name: 'Explorador', line: 'Nenhum hábito explica você. Você vai onde há um bom filme.' },
  },
  facts: {
    films: 'filmes diferentes',
    middleYear: 'o meio dos seus filmes',
    newReleases: 'lançamentos do ano',
    rewatches: 'repetições',
    busiestDay: 'filmes em um dia',
    streakDays: 'dias seguidos',
    topDirector: (name) => `filmes de ${name}`,
    average: 'nota média',
    reviews: 'resenhas escritas',
  },
  guessKicker: 'Adivinhe primeiro',
  askMonth: 'Em que mês você viu mais filmes?',
  askDirector: 'De quem você viu mais filmes?',
  right: 'Você se conhece bem.',
  wrong: 'Desta vez não.',
  answer: (label) => `Era ${label}.`,
  skip: 'Pular',
  filmsWord: 'filmes diferentes',
  status: {
    preparing: { kicker: '2026', title: 'Seu Wrapped está sendo preparado.', body: 'O diário deste ano ainda não está pronto. A história abre aqui quando estiver.' },
    empty: { kicker: '2026', title: 'Um ano quieto.', body: 'Nenhum filme de 2026 no diário. A história começa quando o primeiro entra.' },
    private: { kicker: 'Diário', title: 'Não foi possível abrir este diário.', body: 'Ele é privado, não existe ou não está pronto. Envie um ZIP e o ano fica com você.' },
    undated: { kicker: 'Diário', title: 'Filmes, mas sem diário.', body: 'Os registros não têm data. Coloque a data e o ano aparece aqui.' },
    tiny: (logs) => ({ kicker: 'Ano curto', title: logs === 1 ? 'Um registro.' : `${logs} registros.`, body: 'Filmes sem data não aparecem aqui. Envie um ZIP para ver o ano inteiro.' }),
    partial: { kicker: 'Parcial', title: 'Parte do ano.', body: 'O diário parou antes. Estes cartões são o que pudemos ler. Um ZIP traz o resto.' },
    noRatings: { kicker: 'Nota', title: 'Sem estrelas.', body: 'Nada foi avaliado. Os filmes continuam aqui.' },
    noReviews: { kicker: 'Resenhas', title: 'Sem textos.', body: 'Nenhuma resenha este ano. Os cartões saem dos filmes.' },
  },
  ui: {
    shareImage: 'Compartilhar imagem',
    shareImageBusy: 'Preparando',
    downloadPng: 'Baixar PNG',
    shareLink: 'Compartilhar a história',
    shared: 'Compartilhado',
    downloaded: 'Baixado',
    exportFailed: 'Não foi possível criar a imagem',
    zipCta: 'Enviar um ZIP',
    prepareCta: 'Ver meu resumo',
    pause: 'Pausar',
    play: 'Reproduzir',
    previous: 'Cartão anterior',
    next: 'Próximo cartão',
  },
}

const ID: WrapCopy = {
  cover: 'Semua yang kamu tonton, berurutan.',
  watches: 'tontonan',
  percentile: (pct, people) => ['Kamu menonton lebih banyak dari ', `${pct}%`, ` dari ${people} orang.`],
  oneByOne: 'satu per satu',
  days: (days) => `Dalam ${days} hari berbeda.`,
  hours: 'jam',
  hoursLine: (days) => ['Setara ', `${days} hari`, ' tanpa henti.'],
  hoursShort: 'Kurang dari sehari.',
  onlyKicker: 'cuma kamu',
  onlyLine: (count, people) => [`Tak satu pun dari ${people} orang menonton `, count, ' film ini.'],
  fiveKicker: 'bintang lima',
  fiveMany: (count) => `Kamu memberi 5 bintang ke ${count} film. Muat 12 saja. Lebih pilih-pilih, ya.`,
  fiveOne: 'Kamu memberi 5 bintang ke satu film.',
  fiveTwo: 'Kamu memberi 5 bintang ke dua film.',
  fiveFew: 'Susah dibuat terkesan.',
  fiveAll: 'Semuanya bintang lima.',
  actorKicker: 'aktormu',
  directorKicker: 'sutradaramu',
  noRating: 'tanpa nilai',
  personNone: (count) => `${count} film. Tak satu pun kamu nilai.`,
  personBest: (count, rating) => `${count} film. Nilai tertinggimu: ${rating}/5.`,
  personOne: 'Kamu baru menonton satu filmnya.',
  personTwo: 'Kamu baru menonton dua filmnya.',
  you: 'kamu',
  people: (count) => `${count} orang`,
  lovedLine: 'Penentu selera.',
  missedLine: 'Kurang kena buatmu.',
  middleKicker: 'tahun tengahmu',
  middleLine: 'Separuh lebih lama, separuh lebih baru.',
  decade: (year) => `${String(year).slice(2)}an`,
  sharedKicker: 'film yang sama',
  sharedLine: (count) => ['Ada orang lain yang juga menonton ', count, ' film ini.'],
  firstFilm: 'film pertama',
  lastFilm: 'film terakhir',
  between: (count) => `${count} film di antaranya juga dihitung.`,
  endsKicker: 'Pertama dan terakhir',
  endsTitle: 'Pertama dan terakhir',
  endsTitleEm: 'film',
  streakDays: 'hari berturut-turut',
  rhythmKicker: 'bulan-bulanmu',
  quietMonth: (month, count) => `Bulan paling sepi, ${month}: ${count}.`,
  peakMonth: (month, count) => `${month}: ${count} film.`,
  month: (index) => ID_MONTHS[index - 1] || '',
  shortMonth: (index) => ID_SHORT[index - 1] || '',
  longest: 'Terlama',
  minutes: 'menit',
  heartsKicker: 'hati',
  heartsUnit: 'hati',
  noHearts: 'Jurnal ini tidak punya data suka.',
  genreKicker: 'Kamu terus kembali ke',
  genreShare: (count, pct) => `${count} film, ${pct}% dari semua yang kamu tonton.`,
  reviewsKicker: 'Ulasanmu',
  reviewMeta: (words, chars, pct) => `${words} kata · rata-rata ${chars} karakter · ${pct}% bahasa Turki`,
  topWord: 'Kata yang paling sering kamu tulis',
  times: (count) => `${count} kali.`,
  noneYet: 'Belum ada.',
  yourLine: 'Kalimatmu',
  noLine: 'Tidak ada kalimat pendek tahun ini.',
  spotlightKicker: (name) => `Berapa kali kamu menonton ${name} tahun ini?`,
  twinKicker: 'Film Twin',
  twinShared: (count) => `${count} film yang sama`,
  twinFollow: 'Ikuti di Letterboxd',
  twinCore: 'Inti',
  twinWildcard: 'Joker',
  twinGift: 'Film hadiah',
  twinGiftLine: (rating) => `Dia memberi ${rating}★ — kamu belum mencatatnya`,
  twinYou: 'Kamu',
  twinThem: 'Dia',
  twinOptOut: 'Keluar dari Film Twin',
  personaKicker: (user) => `@${user}, kamu`,
  because: 'Karena',
  personas: {
    timeTraveller: { name: 'Penjelajah Waktu', line: 'Orang lain menonton yang baru keluar. Kamu kembali mencari yang bertahan.' },
    firstWeek: { name: 'Yang Pertama Antre', line: 'Kamu sudah di kursi sementara yang lain masih membaca tentangnya.' },
    comfort: { name: 'Penonton Setia', line: 'Kamu tidak selesai dengan sebuah film hanya karena filmnya selesai.' },
    marathoner: { name: 'Maratonis', line: 'Satu lagi? Buat kamu itu bukan pertanyaan.' },
    completionist: { name: 'Kolektor', line: 'Kamu tidak sekadar suka sutradara. Kamu ikut pindah ke rumahnya.' },
    toughCrowd: { name: 'Susah Dipuaskan', line: 'Film harus membuktikan diri padamu. Karena itu nilai bagusmu berarti.' },
    easyCrush: { name: 'Romantis', line: 'Kamu masuk ingin menyukainya, dan hampir selalu jadi.' },
    writer: { name: 'Kritikus', line: 'Kredit belum habis dan kamu sudah menulis.' },
    regular: { name: 'Langganan', line: 'Hari demi hari, kursi yang sama. Proyektor sudah kenal kamu.' },
    explorer: { name: 'Penjelajah', line: 'Satu kebiasaan tidak cukup menjelaskanmu. Kamu pergi ke mana film bagus berada.' },
  },
  facts: {
    films: 'film berbeda',
    middleYear: 'tengah-tengah filmmu',
    newReleases: 'rilis tahun ini',
    rewatches: 'tontonan ulang',
    busiestDay: 'film dalam sehari',
    streakDays: 'hari berturut-turut',
    topDirector: (name) => `film oleh ${name}`,
    average: 'rata-rata nilai',
    reviews: 'ulasan ditulis',
  },
  guessKicker: 'Tebak dulu',
  askMonth: 'Bulan apa kamu paling banyak menonton film?',
  askDirector: 'Film siapa yang paling banyak kamu tonton?',
  right: 'Kamu kenal dirimu sendiri.',
  wrong: 'Kali ini tidak.',
  answer: (label) => `Jawabannya ${label}.`,
  skip: 'Lewati',
  filmsWord: 'film berbeda',
  status: {
    preparing: { kicker: '2026', title: 'Wrapped-mu sedang disiapkan.', body: 'Jurnal tahun ini belum siap. Ceritanya akan terbuka di sini begitu siap.' },
    empty: { kicker: '2026', title: 'Tahun yang tenang.', body: 'Tidak ada film 2026 di jurnal. Cerita dimulai saat yang pertama masuk.' },
    private: { kicker: 'Jurnal', title: 'Jurnal ini tidak bisa dibuka.', body: 'Mungkin privat, hilang, atau belum siap. Unggah ZIP dan tahunmu tetap bersamamu.' },
    undated: { kicker: 'Jurnal', title: 'Ada film, tapi tanpa jurnal.', body: 'Catatanmu tanpa tanggal. Beri tanggal dan tahunmu akan tersusun di sini.' },
    tiny: (logs) => ({ kicker: 'Tahun singkat', title: logs === 1 ? 'Satu catatan.' : `${logs} catatan.`, body: 'Film tanpa tanggal tidak muncul di sini. Unggah ZIP untuk melihat setahun penuh.' }),
    partial: { kicker: 'Sebagian', title: 'Sebagian dari tahunmu.', body: 'Jurnalnya terputus. Kartu ini dari catatan yang bisa kami baca. ZIP membawa sisanya.' },
    noRatings: { kicker: 'Nilai', title: 'Tanpa bintang.', body: 'Tidak ada yang dinilai. Filmnya tetap ada.' },
    noReviews: { kicker: 'Ulasan', title: 'Tanpa tulisan.', body: 'Tidak ada ulasan tahun ini. Kartu dibuat dari filmnya.' },
  },
  ui: {
    shareImage: 'Bagikan gambar',
    shareImageBusy: 'Menyiapkan',
    downloadPng: 'Unduh PNG',
    shareLink: 'Bagikan ceritanya',
    shared: 'Dibagikan',
    downloaded: 'Diunduh',
    exportFailed: 'Gambar gagal dibuat',
    zipCta: 'Unggah ZIP',
    prepareCta: 'Lihat ringkasanmu',
    pause: 'Jeda',
    play: 'Putar',
    previous: 'Kartu sebelumnya',
    next: 'Kartu berikutnya',
  },
}

const FR: WrapCopy = {
  cover: 'Tout ce que tu as vu, dans l’ordre.',
  watches: 'visionnages',
  percentile: (pct, people) => ['Tu as vu plus que ', `${pct}%`, ` de ${people} personnes.`],
  oneByOne: 'un par un',
  days: (days) => `Sur ${days} jours différents.`,
  hours: 'heures',
  hoursLine: (days) => ['Soit ', `${days} jours`, ' d’affilée.'],
  hoursShort: 'Moins d’une journée.',
  onlyKicker: 'rien que toi',
  onlyLine: (count, people) => [`Personne parmi ${people} n’a vu ces `, count, ' films.'],
  fiveKicker: 'cinq étoiles',
  fiveMany: (count) => `Tu as mis 5 étoiles à ${count} films. 12 tiennent ici. Sois plus difficile.`,
  fiveOne: 'Tu as mis 5 étoiles à un film.',
  fiveTwo: 'Tu as mis 5 étoiles à deux films.',
  fiveFew: 'Pas facile à convaincre.',
  fiveAll: 'Tous cinq étoiles.',
  actorKicker: 'ton interprète',
  directorKicker: 'ta réalisation',
  noRating: 'pas noté',
  personNone: (count) => `${count} films. Tu n’en as noté aucun.`,
  personBest: (count, rating) => `${count} films. Ta meilleure note : ${rating}/5.`,
  personOne: 'Tu n’as vu qu’un de ses films.',
  personTwo: 'Tu n’as vu que deux de ses films.',
  you: 'toi',
  people: (count) => `${count} personnes`,
  lovedLine: 'Prescripteur.',
  missedLine: 'Pas pour toi.',
  middleKicker: 'ton année médiane',
  middleLine: 'Moitié plus anciens, moitié plus récents.',
  decade: (year) => `${String(year).slice(2)}s`,
  sharedKicker: 'films en commun',
  sharedLine: (count) => ['Quelqu’un d’autre a vu ces ', count, ' films aussi.'],
  firstFilm: 'premier film',
  lastFilm: 'dernier film',
  between: (count) => `Les ${count} entre les deux comptent aussi.`,
  endsKicker: 'Premier et dernier',
  endsTitle: 'Ton premier et dernier',
  endsTitleEm: 'film',
  streakDays: 'jours d’affilée',
  rhythmKicker: 'tes mois',
  quietMonth: (month, count) => `Mois le plus calme, ${month} : ${count}.`,
  peakMonth: (month, count) => `${month} : ${count} films.`,
  month: (index) => FR_MONTHS[index - 1] || '',
  shortMonth: (index) => FR_SHORT[index - 1] || '',
  longest: 'Le plus long',
  minutes: 'minutes',
  heartsKicker: 'cœurs',
  heartsUnit: 'cœurs',
  noHearts: 'Ce journal n’a pas de données de mentions j’aime.',
  genreKicker: 'Tu revenais toujours à',
  genreShare: (count, pct) => `${count} ${count === 1 ? 'film' : 'films'}, ${pct}% de tout ce que tu as vu.`,
  reviewsKicker: 'Tes critiques',
  reviewMeta: (words, chars, pct) => `${words} mots · ${chars} caractères en moyenne · ${pct}% en turc`,
  topWord: 'Le mot que tu as le plus écrit',
  times: (count) => `${count} fois.`,
  noneYet: 'Pas encore.',
  yourLine: 'Ta phrase',
  noLine: 'Pas de petite phrase cette année.',
  spotlightKicker: (name) => `Combien de fois as-tu vu ${name} cette année ?`,
  twinKicker: 'Film Twin',
  twinShared: (count) => `${count} films en commun`,
  twinFollow: 'Suivre sur Letterboxd',
  twinCore: 'Central',
  twinWildcard: 'Joker',
  twinGift: 'Film cadeau',
  twinGiftLine: (rating) => `A mis ${rating}★ — toi, tu ne l’as pas encore noté`,
  twinYou: 'Toi',
  twinThem: 'L’autre',
  twinOptOut: 'Quitter Film Twin',
  personaKicker: (user) => `@${user}, tu es`,
  because: 'Parce que',
  personas: {
    timeTraveller: { name: 'Voyageur du temps', line: 'Les autres ont vu ce qui sortait. Toi, tu es retourné chercher ce qui reste.' },
    firstWeek: { name: 'Premier de la file', line: 'Tu étais déjà en salle pendant que les autres lisaient encore dessus.' },
    comfort: { name: 'Fidèle au fauteuil', line: 'Tu ne quittes pas un film juste parce qu’il est fini.' },
    marathoner: { name: 'Marathonien', line: 'Encore un ? Pour toi, ce n’était jamais une question.' },
    completionist: { name: 'Complétiste', line: 'Tu n’aimes pas un réalisateur : tu emménages chez lui.' },
    toughCrowd: { name: 'Difficile à convaincre', line: 'Les films doivent mériter ta note. C’est pour ça qu’une bonne note de toi compte.' },
    easyCrush: { name: 'Romantique', line: 'Tu entres en voulant aimer, et la plupart du temps tu aimes.' },
    writer: { name: 'Critique', line: 'Le générique défile et tu écris déjà.' },
    regular: { name: 'Habitué', line: 'Jour après jour, même fauteuil. Le projecteur te connaît.' },
    explorer: { name: 'Explorateur', line: 'Aucune habitude ne t’explique. Tu vas là où il y a un bon film.' },
  },
  facts: {
    films: 'films différents',
    middleYear: 'le milieu de tes films',
    newReleases: 'sorties de l’année',
    rewatches: 'revoyures',
    busiestDay: 'films en un jour',
    streakDays: 'jours d’affilée',
    topDirector: (name) => `films de ${name}`,
    average: 'note moyenne',
    reviews: 'critiques écrites',
  },
  guessKicker: 'Devine d’abord',
  askMonth: 'Quel mois as-tu vu le plus de films ?',
  askDirector: 'De qui as-tu vu le plus de films ?',
  right: 'Tu te connais bien.',
  wrong: 'Pas cette fois.',
  answer: (label) => `C’était ${label}.`,
  skip: 'Passer',
  filmsWord: 'films différents',
  status: {
    preparing: { kicker: '2026', title: 'Ton Wrapped se prépare.', body: 'Le journal de cette année n’est pas encore prêt. L’histoire s’ouvrira ici quand il le sera.' },
    empty: { kicker: '2026', title: 'Une année calme.', body: 'Aucun film de 2026 dans le journal. L’histoire commence quand le premier arrive.' },
    private: { kicker: 'Journal', title: 'Impossible d’ouvrir ce journal.', body: 'Il est privé, absent ou pas encore prêt. Envoie un ZIP et l’année reste avec toi.' },
    undated: { kicker: 'Journal', title: 'Des films, mais pas de journal.', body: 'Tes entrées n’ont pas de date. Mets une date et l’année s’aligne ici.' },
    tiny: (logs) => ({ kicker: 'Année courte', title: logs === 1 ? 'Une entrée.' : `${logs} entrées.`, body: 'Les films sans date n’apparaissent pas ici. Envoie un ZIP pour voir l’année entière.' }),
    partial: { kicker: 'Partiel', title: 'Une partie de l’année.', body: 'Le journal s’est arrêté tôt. Ces cartes viennent de ce qu’on a pu lire. Un ZIP apporte le reste.' },
    noRatings: { kicker: 'Note', title: 'Pas d’étoiles.', body: 'Rien n’a été noté. Les films sont toujours là.' },
    noReviews: { kicker: 'Critiques', title: 'Pas d’écrits.', body: 'Aucune critique cette année. Les cartes viennent des films.' },
  },
  ui: {
    shareImage: 'Partager l’image',
    shareImageBusy: 'Préparation',
    downloadPng: 'Télécharger le PNG',
    shareLink: 'Partager l’histoire',
    shared: 'Partagé',
    downloaded: 'Téléchargé',
    exportFailed: 'Image impossible à créer',
    zipCta: 'Envoie un ZIP',
    prepareCta: 'Voir mon résumé',
    pause: 'Pause',
    play: 'Lire',
    previous: 'Carte précédente',
    next: 'Carte suivante',
  },
}

const ZH: WrapCopy = {
  cover: '你今年看過的一切，依序呈現。',
  watches: '觀影次數',
  percentile: (pct, people) => ['你看得比 ', `${pct}%`, ` 的 ${people} 人還多。`],
  oneByOne: '一部一部',
  days: (days) => `分布在 ${days} 個日子。`,
  hours: '小時',
  hoursLine: (days) => ['相當於不間斷 ', `${days} 天`, '。'],
  hoursShort: '不到一天。',
  onlyKicker: '只有你',
  onlyLine: (count, people) => [`${people} 人當中，沒有人看過這 `, count, ' 部片。'],
  fiveKicker: '五星',
  fiveMany: (count) => `你給了 ${count} 部片五星。這裡只放得下 12 部。挑剔一點吧。`,
  fiveOne: '你只給了一部片五星。',
  fiveTwo: '你只給了兩部片五星。',
  fiveFew: '很難取悅。',
  fiveAll: '全部五星。',
  actorKicker: '你的演員',
  directorKicker: '你的導演',
  noRating: '未評分',
  personNone: (count) => `${count} 部片，你都沒有評分。`,
  personBest: (count, rating) => `${count} 部片。你給的最高分：${rating}/5。`,
  personOne: '你只看過對方的一部片。',
  personTwo: '你只看過對方的兩部片。',
  you: '你',
  people: (count) => `${count} 人`,
  lovedLine: '意見領袖。',
  missedLine: '不太對你的胃口。',
  middleKicker: '你的中位年份',
  middleLine: '一半更早，一半更新。',
  decade: (year) => `${String(year).slice(2)} 年代`,
  sharedKicker: '共同片單',
  sharedLine: (count) => ['還有另一個人也看過這 ', count, ' 部片。'],
  firstFilm: '第一部',
  lastFilm: '最新一部',
  between: (count) => `中間的 ${count} 部也算進去了。`,
  endsKicker: '最先與最後',
  endsTitle: '今年最先與最後',
  endsTitleEm: '看的電影',
  streakDays: '天連續',
  rhythmKicker: '你的月份',
  quietMonth: (month, count) => `最安靜的月份 ${month}：${count}。`,
  peakMonth: (month, count) => `${month}：${count} 部片。`,
  month: (index) => ZH_MONTHS[index - 1] || '',
  shortMonth: (index) => ZH_SHORT[index - 1] || '',
  longest: '最長的一部',
  minutes: '分鐘',
  heartsKicker: '愛心',
  heartsUnit: '個愛心',
  noHearts: '這份日記沒有按讚資料。',
  genreKicker: '你一再回到',
  genreShare: (count, pct) => `${count} 部片，占你看過全部的 ${pct}%。`,
  reviewsKicker: '你的評論',
  reviewMeta: (words, chars, pct) => `${words} 字 · 平均 ${chars} 字元 · ${pct}% 土耳其文`,
  topWord: '你最常寫的字',
  times: (count) => `${count} 次。`,
  noneYet: '還沒有。',
  yourLine: '你的那句話',
  noLine: '今年沒有短句。',
  spotlightKicker: (name) => `今年你看了幾次 ${name}？`,
  twinKicker: 'Film Twin',
  twinShared: (count) => `${count} 部共同片`,
  twinFollow: '在 Letterboxd 追蹤',
  twinCore: '核心',
  twinWildcard: '驚喜',
  twinGift: '禮物片',
  twinGiftLine: (rating) => `對方給了 ${rating}★ — 你還沒記錄`,
  twinYou: '你',
  twinThem: '對方',
  twinOptOut: '退出 Film Twin',
  personaKicker: (user) => `@${user}，你是`,
  because: '因為',
  personas: {
    timeTraveller: { name: '時光旅人', line: '大家都在看新片。你回頭去找留下來的。' },
    firstWeek: { name: '搶先看的人', line: '別人還在讀介紹，你已經坐在位子上了。' },
    comfort: { name: '熟悉的觀眾', line: '片子結束了，你卻還沒跟它道別。' },
    marathoner: { name: '馬拉松跑者', line: '再一部？對你來說從來不是問題。' },
    completionist: { name: '全集收藏家', line: '你不只是喜歡一個導演，你直接搬去住。' },
    toughCrowd: { name: '很難取悅', line: '片子得先證明自己。所以你的好評才有分量。' },
    easyCrush: { name: '無可救藥的浪漫', line: '你帶著想喜歡的心情進場，大多數時候也真的喜歡。' },
    writer: { name: '影評人', line: '片尾名單還在跑，你已經開始寫。' },
    regular: { name: '常客', line: '一天又一天，同一個位子。放映機都認得你。' },
    explorer: { name: '探險家', line: '沒有一種習慣能解釋你。好片在哪，你就去哪。' },
  },
  facts: {
    films: '不同電影',
    middleYear: '你電影的中間點',
    newReleases: '今年新片',
    rewatches: '重看',
    busiestDay: '一天看的電影',
    streakDays: '天連續',
    topDirector: (name) => `${name} 的電影`,
    average: '平均評分',
    reviews: '寫的評論',
  },
  guessKicker: '先猜猜看',
  askMonth: '哪一個月你看最多電影？',
  askDirector: '你看最多誰的電影？',
  right: '你很了解自己。',
  wrong: '這次沒猜到。',
  answer: (label) => `答案是 ${label}。`,
  skip: '跳過',
  filmsWord: '不同電影',
  status: {
    preparing: { kicker: '2026', title: '你的回顧正在準備中。', body: '今年的日記還沒準備好。準備好時，故事會在這裡打開。' },
    empty: { kicker: '2026', title: '安靜的一年。', body: '日記裡沒有 2026 年的電影。第一部出現時，故事就開始了。' },
    private: { kicker: '日記', title: '我們打不開這份日記。', body: '可能是隱私的、不存在的，或還沒準備好。上傳 ZIP，年份就留在你手上。' },
    undated: { kicker: '日記', title: '有電影，但沒有日記。', body: '記錄沒有日期。補上日期，你的年份就會在這裡排好。' },
    tiny: (logs) => ({ kicker: '短年份', title: logs === 1 ? '只有一筆。' : `${logs} 筆。`, body: '沒有日期的電影不會出現在這裡。上傳 ZIP 就能看到整年。' }),
    partial: { kicker: '部分', title: '這是一部分的年份。', body: '日記提早中斷了。這些卡片來自我們讀到的記錄。ZIP 會帶來其餘的。' },
    noRatings: { kicker: '評分', title: '沒有星星。', body: '你都沒評分。電影還在這裡。' },
    noReviews: { kicker: '評論', title: '沒有文字。', body: '今年沒有評論。卡片是由電影組成的。' },
  },
  ui: {
    shareImage: '分享圖片',
    shareImageBusy: '準備中',
    downloadPng: '下載 PNG',
    shareLink: '分享故事',
    shared: '已分享',
    downloaded: '已下載',
    exportFailed: '無法產生圖片',
    zipCta: '改為上傳 ZIP',
    prepareCta: '查看我的回顧',
    pause: '暫停',
    play: '播放',
    previous: '上一張',
    next: '下一張',
  },
}

const COPY: Record<WrapLocale, WrapCopy> = { en: EN, tr: TR, es: ES, pt: PT, id: ID, fr: FR, zh: ZH }

export function wrapCopy(locale: WrapLocale): WrapCopy {
  return COPY[locale] ?? EN
}

/** 1,5 rather than 1.5 in the comma languages, as the prototype does. */
const COMMA_DECIMAL = new Set<WrapLocale>(['tr', 'es', 'pt', 'id', 'fr'])

export function wrapInt(locale: WrapLocale, value: number): string {
  return new Intl.NumberFormat(WRAP_TAGS[locale] ?? 'en-US').format(Math.round(value))
}

export function wrapOneDecimal(locale: WrapLocale, value: number): string {
  const fixed = (Math.round(value * 10) / 10).toFixed(1)
  return COMMA_DECIMAL.has(locale) ? fixed.replace('.', ',') : fixed
}

/** A plain number as a label: 2, or 2.5. */
export function wrapNumber(locale: WrapLocale, value: number): string {
  const text = Number.isInteger(value) ? String(value) : (Math.round(value * 100) / 100).toString()
  return COMMA_DECIMAL.has(locale) ? text.replace('.', ',') : text
}

/** "22 December" in the wrap's language, from an ISO day. */
export function wrapDate(locale: WrapLocale, iso: string, style: 'day' | 'upper' = 'day'): string {
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`)
  if (Number.isNaN(date.getTime())) return iso
  const tag = WRAP_TAGS[locale] ?? 'en-US'
  try {
    const text = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'long' }).format(date)
    return style === 'upper' ? text.toLocaleUpperCase(tag) : text
  } catch {
    return iso
  }
}
