import type { PersonaId } from '@/lib/wrap-moments/moments'

import { WRAP_TAGS, type WrapLocale } from './locale'

/** before, accent, after. The accent is the one number or word the line is about. */
export type Accent = [string, string, string]

export type WrapCopy = {
  cover: string
  watches: string
  hoursLine: (days: string) => Accent
  hoursShort: string
  hoursLegend: (each: string, step: number, unit: 'day' | 'week') => string
  onlyLine: (count: string, people: string) => Accent
  fiveFew: string
  fiveMore: (count: string) => string
  noRating: string
  personNone: (count: string) => string
  personCount: (count: string) => string
  personBest: (count: string, rating: string) => string
  personOne: string
  personTwo: string
  you: string
  people: (count: string) => string
  middleLine: string
  decade: (year: number) => string
  quietMonth: (month: string, count: number) => string
  month: (index: number) => string
  shortMonth: (index: number) => string
  genreShare: (count: number, pct: number) => string
  reviewMeta: (words: string, chars: string, pct: number) => string
  topWord: string
  times: (count: number) => string
  noneYet: string
  noLine: string
  twinShared: (count: number) => string
  twinFollow: string
  twinCore: string
  twinWildcard: string
  twinGift: string
  twinGiftLine: (rating: number) => string
  twinYou: string
  twinThem: string
  twinOptOut: string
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
  hoursLine: (days) => ['That is ', `${days} days`, ' non-stop.'],
  hoursShort: 'Less than a day.',
  hoursLegend: (each, step, unit) => `${step === 1 ? 'Each dot is one hour.' : `Each dot is ${each} hours.`} Orange is one full ${unit}.`,
  onlyLine: (count, people) => [`None of ${people} people watched these `, count, ' films.'],
  fiveFew: 'Hard to impress.',
  fiveMore: (count) => `+${count} more`,
  noRating: 'no rating',
  personNone: (count) => `${count} films. You rated none.`,
  personCount: (count) => `${count} films.`,
  personBest: (count, rating) => `${count} films. Your best rating: ${rating}/5.`,
  personOne: 'You have only seen one of their films.',
  personTwo: 'You have only seen two of their films.',
  you: 'you',
  people: (count) => `${count} people`,
  middleLine: 'Half are older, half are newer.',
  decade: (year) => `${String(year).slice(2)}s`,
  quietMonth: (month, count) => `Quietest month ${month}: ${count}.`,
  month: (index) => EN_MONTHS[index - 1] || '',
  shortMonth: (index) => EN_SHORT[index - 1] || '',
  genreShare: (count, pct) => `${count} ${count === 1 ? 'film' : 'films'}, ${pct}% of everything you watched.`,
  reviewMeta: (words, chars, pct) => `${words} words · ${chars} characters on average · ${pct}% Turkish`,
  topWord: 'The word you wrote most',
  times: (count) => `${count} times.`,
  noneYet: 'Not yet.',
  noLine: 'No short line this year.',
  twinShared: (count) => (count === 1 ? '1 shared film' : `${count} shared films`),
  twinFollow: 'Follow on Letterboxd',
  twinCore: 'Core',
  twinWildcard: 'Wildcard',
  twinGift: 'Gift film',
  twinGiftLine: (rating) => `They gave it ${rating}★, and you haven't logged it yet`,
  twinYou: 'You',
  twinThem: 'Them',
  twinOptOut: 'Opt out of Film Twin',
  because: 'Here’s why',
  personas: {
    timeTraveller: { name: 'Old Soul', line: 'Everyone else watched what came out. You went back for what lasted.' },
    firstWeek: { name: 'Opening Night', line: 'You were in your seat while everyone else was still reading about it.' },
    comfort: { name: 'Again?', line: 'You don’t finish with a film just because it ended.' },
    marathoner: { name: 'All-Day Pass', line: 'One more? For you that was never a question.' },
    completionist: { name: 'Director’s Cut', line: 'You don’t like a director. You move in with them.' },
    toughCrowd: { name: 'Cinephile', line: 'Films have to earn it with you. A good rating from you means something.' },
    easyCrush: { name: 'Film Flirt', line: 'You walk in wanting to love it, and most of the time you do.' },
    writer: { name: 'No One Asked', line: 'The credits roll and you’re already writing.' },
    regular: { name: 'Regular', line: 'Day after day, same seat. The projector knows you.' },
    explorer: { name: 'Wildcard', line: 'No single habit explains you. You go wherever a good film is.' },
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
  askMonth: 'Which month did you watch the most films?',
  askDirector: 'Whose films did you watch most?',
  right: 'You know yourself.',
  wrong: 'Not this time.',
  answer: (label) => `It was ${label}.`,
  skip: 'Skip',
  filmsWord: 'different films',
  status: {
        preparing: { kicker: '2026', title: 'No 2026 wrap here yet.', body: 'There is no 2026 wrap for this username yet. Join the list with it and we email you the wrap within a few days.' },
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
    prepareCta: 'Join the list',
    pause: 'Pause',
    play: 'Play',
    previous: 'Previous card',
    next: 'Next card',
  },
}

const TR: WrapCopy = {
  cover: 'Bu yıl izlediklerin, sırasıyla.',
  watches: 'izleme',
  hoursLine: (days) => ['Kesintisiz ', `${days} gün`, ' eder.'],
  hoursShort: 'Bir günden az.',
  hoursLegend: (each, step, unit) => `${step === 1 ? 'Her nokta bir saat.' : `Her nokta ${each} saat.`} Turuncu bir tam ${unit === 'day' ? 'gün' : 'hafta'}.`,
  onlyLine: (count, people) => ['Bu ', count, ` filmi ${people} kişiden kimse izlememiş.`],
  fiveFew: 'Zor beğeniyorsun.',
  fiveMore: (count) => `+${count} tane daha`,
  noRating: 'puan yok',
  personNone: (count) => `${count} film. Hiçbirine puan vermemişsin.`,
  personCount: (count) => `${count} film.`,
  personBest: (count, rating) => `${count} film. En yüksek puanın: ${rating}/5.`,
  personOne: 'Zaten tek filmini izlemişsin.',
  personTwo: 'İki filmini izlemişsin zaten.',
  you: 'sen',
  people: (count) => `${count} kişi`,
  middleLine: 'Yarısı daha eski, yarısı daha yeni.',
  decade: (year) => `${String(year).slice(2)}’${({ '00': 'ler', '10': 'lar', '20': 'ler', '30': 'lar', '40': 'lar', '50': 'ler', '60': 'lar', '70': 'ler', '80': 'ler', '90': 'lar' } as Record<string, string>)[String(year).slice(2)] || 'ler'}`,
  quietMonth: (month, count) => `En sakin ay ${month}: ${count}.`,
  month: (index) => TR_MONTHS[index - 1] || '',
  shortMonth: (index) => TR_SHORT[index - 1] || '',
  genreShare: (count, pct) => `${count} film. İzlediklerinin %${pct} kadarı.`,
  reviewMeta: (words, chars, pct) => `${words} kelime · ortalama ${chars} karakter · %${pct} Türkçe`,
  topWord: 'En çok yazdığın kelime',
  times: (count) => `${count} kez.`,
  noneYet: 'Henüz yok.',
  noLine: 'Bu yıl kısa bir cümle yok.',
  twinShared: (count) => `${count} ortak film`,
  twinFollow: "Letterboxd'da takip et",
  twinCore: 'Çekirdek',
  twinWildcard: 'Joker',
  twinGift: 'Hediye film',
  twinGiftLine: (rating) => `O ${rating}★ verdi, sen henüz kaydetmedin`,
  twinYou: 'Sen',
  twinThem: 'O',
  twinOptOut: "Film Twin'den çık",
  because: 'Çünkü',
  personas: {
    timeTraveller: { name: 'Eski Toprak', line: 'Herkes yeni çıkanı izledi. Sen geriye gidip kalıcı olanı buldun.' },
    firstWeek: { name: 'Fütürist', line: 'Herkes hakkında yazılanları okurken sen çoktan koltuğundaydın.' },
    comfort: { name: 'Yine mi?', line: 'Bir film bitti diye seninle işi bitmiyor.' },
    marathoner: { name: 'Tam Gün Bilet', line: 'Bir film daha mı? Senin için bu hiç soru olmadı.' },
    completionist: { name: 'Baştan Sona', line: 'Bir yönetmeni sevmiyorsun, resmen yanına taşınıyorsun.' },
    toughCrowd: { name: 'Sinefil', line: 'Filmler senden puanı hak ederek alıyor. O yüzden iyi puanının değeri var.' },
    easyCrush: { name: 'Flörtöz', line: 'Filme sevmek için giriyorsun, çoğu zaman da seviyorsun.' },
    writer: { name: 'Kimse Sormadı', line: 'Jenerik akarken sen çoktan yazmaya başlıyorsun.' },
    regular: { name: 'Müdavim', line: 'Her gün aynı koltuk. Makinist seni tanıyor.' },
    explorer: { name: 'Joker', line: 'Tek bir alışkanlık seni anlatmıyor. İyi film neredeyse oradasın.' },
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
  askMonth: 'En çok filmi hangi ay izledin?',
  askDirector: 'En çok kimin filmlerini izledin?',
  right: 'Kendini iyi tanıyorsun.',
  wrong: 'Bu sefer olmadı.',
  answer: (label) => `Cevap: ${label}.`,
  skip: 'Geç',
  filmsWord: 'farklı film',
  status: {
        preparing: { kicker: '2026', title: 'Henüz 2026 özeti yok.', body: 'Bu kullanıcı adı için henüz 2026 özeti yok. Bu adla listeye katıl, özetini birkaç gün içinde e-postana gönderelim.' },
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
    prepareCta: 'Listeye katıl',
    pause: 'Duraklat',
    play: 'Oynat',
    previous: 'Önceki kart',
    next: 'Sonraki kart',
  },
}

const ES: WrapCopy = {
  cover: 'Todo lo que viste, en orden.',
  watches: 'visionados',
  hoursLine: (days) => ['Son ', `${days} días`, ' sin parar.'],
  hoursShort: 'Menos de un día.',
  hoursLegend: (each, step, unit) => `${step === 1 ? 'Cada punto es una hora.' : `Cada punto son ${each} horas.`} El naranja es ${unit === 'day' ? 'un día completo' : 'una semana completa'}.`,
  onlyLine: (count, people) => [`Nadie entre ${people} personas vio estas `, count, ' películas.'],
  fiveFew: 'Difícil de convencer.',
  fiveMore: (count) => `+${count} más`,
  noRating: 'sin nota',
  personNone: (count) => `${count} películas. No puntuaste ninguna.`,
  personCount: (count) => `${count} películas.`,
  personBest: (count, rating) => `${count} películas. Tu mejor nota: ${rating}/5.`,
  personOne: 'Solo has visto una de sus películas.',
  personTwo: 'Solo has visto dos de sus películas.',
  you: 'tú',
  people: (count) => `${count} personas`,
  middleLine: 'La mitad son anteriores, la mitad posteriores.',
  decade: (year) => `${String(year).slice(2)}s`,
  quietMonth: (month, count) => `Mes más tranquilo, ${month}: ${count}.`,
  month: (index) => ES_MONTHS[index - 1] || '',
  shortMonth: (index) => ES_SHORT[index - 1] || '',
  genreShare: (count, pct) => `${count} ${count === 1 ? 'película' : 'películas'}, el ${pct}% de todo lo que viste.`,
  reviewMeta: (words, chars, pct) => `${words} palabras · ${chars} caracteres de media · ${pct}% en turco`,
  topWord: 'La palabra que más escribiste',
  times: (count) => `${count} veces.`,
  noneYet: 'Todavía no.',
  noLine: 'Este año no hay una frase corta.',
  twinShared: (count) => `${count} películas en común`,
  twinFollow: 'Seguir en Letterboxd',
  twinCore: 'Central',
  twinWildcard: 'Comodín',
  twinGift: 'Película regalo',
  twinGiftLine: (rating) => `Le dio ${rating}★, y tú aún no la has marcado`,
  twinYou: 'Tú',
  twinThem: 'Esa persona',
  twinOptOut: 'Salir de Film Twin',
  because: 'Porque',
  personas: {
    timeTraveller: { name: 'Alma Vieja', line: 'Los demás vieron lo que se estrenó. Tú fuiste a buscar lo que permanece.' },
    firstWeek: { name: 'Noche de Estreno', line: 'Ya estabas en tu butaca mientras los demás leían sobre ella.' },
    comfort: { name: '¿Otra vez?', line: 'No acabas con una película solo porque se haya terminado.' },
    marathoner: { name: 'Pase de Todo el Día', line: '¿Otra más? Para ti eso nunca fue una pregunta.' },
    completionist: { name: 'Versión del Director', line: 'No te gusta un director: te mudas con él.' },
    toughCrowd: { name: 'Cinéfilo', line: 'Las películas tienen que ganarse tu nota. Por eso una buena nota tuya vale.' },
    easyCrush: { name: 'Enamoradizo', line: 'Entras queriendo amarla y casi siempre lo consigues.' },
    writer: { name: 'Nadie lo Pidió', line: 'Empiezan los créditos y ya estás escribiendo.' },
    regular: { name: 'Habitual', line: 'Día tras día, la misma butaca. El proyector ya te conoce.' },
    explorer: { name: 'Comodín', line: 'Ninguna costumbre te explica. Vas adonde hay una buena película.' },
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
  askMonth: '¿En qué mes viste más películas?',
  askDirector: '¿De quién viste más películas?',
  right: 'Te conoces bien.',
  wrong: 'Esta vez no.',
  answer: (label) => `Era ${label}.`,
  skip: 'Saltar',
  filmsWord: 'películas distintas',
  status: {
        preparing: { kicker: '2026', title: 'Aún no hay resumen de 2026.', body: 'Todavía no hay un resumen de 2026 para este usuario. Únete a la lista con él y te lo enviamos por correo en unos días.' },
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
    prepareCta: 'Unirme a la lista',
    pause: 'Pausa',
    play: 'Reproducir',
    previous: 'Tarjeta anterior',
    next: 'Tarjeta siguiente',
  },
}

const PT: WrapCopy = {
  cover: 'Tudo o que você viu, em ordem.',
  watches: 'sessões',
  hoursLine: (days) => ['São ', `${days} dias`, ' sem parar.'],
  hoursShort: 'Menos de um dia.',
  hoursLegend: (each, step, unit) => `${step === 1 ? 'Cada ponto é uma hora.' : `Cada ponto são ${each} horas.`} O laranja é ${unit === 'day' ? 'um dia inteiro' : 'uma semana inteira'}.`,
  onlyLine: (count, people) => [`Ninguém entre ${people} pessoas viu estes `, count, ' filmes.'],
  fiveFew: 'Difícil de agradar.',
  fiveMore: (count) => `+${count} a mais`,
  noRating: 'sem nota',
  personNone: (count) => `${count} filmes. Você não deu nota a nenhum.`,
  personCount: (count) => `${count} filmes.`,
  personBest: (count, rating) => `${count} filmes. Sua maior nota: ${rating}/5.`,
  personOne: 'Você só viu um filme dele.',
  personTwo: 'Você só viu dois filmes dele.',
  you: 'você',
  people: (count) => `${count} pessoas`,
  middleLine: 'Metade é mais antiga, metade mais nova.',
  decade: (year) => `${String(year).slice(2)}s`,
  quietMonth: (month, count) => `Mês mais quieto, ${month}: ${count}.`,
  month: (index) => PT_MONTHS[index - 1] || '',
  shortMonth: (index) => PT_SHORT[index - 1] || '',
  genreShare: (count, pct) => `${count} ${count === 1 ? 'filme' : 'filmes'}, ${pct}% de tudo o que você viu.`,
  reviewMeta: (words, chars, pct) => `${words} palavras · ${chars} caracteres em média · ${pct}% em turco`,
  topWord: 'A palavra que você mais escreveu',
  times: (count) => `${count} vezes.`,
  noneYet: 'Ainda não.',
  noLine: 'Nenhuma frase curta este ano.',
  twinShared: (count) => `${count} filmes em comum`,
  twinFollow: 'Seguir no Letterboxd',
  twinCore: 'Central',
  twinWildcard: 'Curinga',
  twinGift: 'Filme presente',
  twinGiftLine: (rating) => `Deu ${rating}★, e você ainda não registrou`,
  twinYou: 'Você',
  twinThem: 'A pessoa',
  twinOptOut: 'Sair do Film Twin',
  because: 'Porque',
  personas: {
    timeTraveller: { name: 'Alma Velha', line: 'Todo mundo viu o que estreou. Você foi atrás do que ficou.' },
    firstWeek: { name: 'Noite de Estreia', line: 'Você já estava na poltrona enquanto os outros liam sobre o filme.' },
    comfort: { name: 'De novo?', line: 'Você não termina com um filme só porque ele acabou.' },
    marathoner: { name: 'Ingresso Dia Inteiro', line: 'Mais um? Para você isso nunca foi pergunta.' },
    completionist: { name: 'Versão do Diretor', line: 'Você não gosta de um diretor. Você vai morar com ele.' },
    toughCrowd: { name: 'Cinéfilo', line: 'Os filmes têm que merecer sua nota. Por isso uma nota boa sua vale.' },
    easyCrush: { name: 'Paquerador de Cinema', line: 'Você entra querendo amar, e quase sempre ama.' },
    writer: { name: 'Ninguém Pediu', line: 'Os créditos sobem e você já está escrevendo.' },
    regular: { name: 'Freguês', line: 'Dia após dia, mesma poltrona. O projetor já te conhece.' },
    explorer: { name: 'Curinga', line: 'Nenhum hábito explica você. Você vai onde há um bom filme.' },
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
  askMonth: 'Em que mês você viu mais filmes?',
  askDirector: 'De quem você viu mais filmes?',
  right: 'Você se conhece bem.',
  wrong: 'Desta vez não.',
  answer: (label) => `Era ${label}.`,
  skip: 'Pular',
  filmsWord: 'filmes diferentes',
  status: {
        preparing: { kicker: '2026', title: 'Ainda não há resumo de 2026.', body: 'Ainda não existe um resumo de 2026 para este usuário. Entre na lista com ele e enviamos o resumo por e-mail em poucos dias.' },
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
    prepareCta: 'Entrar na lista',
    pause: 'Pausar',
    play: 'Reproduzir',
    previous: 'Cartão anterior',
    next: 'Próximo cartão',
  },
}

const ID: WrapCopy = {
  cover: 'Semua yang kamu tonton, berurutan.',
  watches: 'tontonan',
  hoursLine: (days) => ['Setara ', `${days} hari`, ' tanpa henti.'],
  hoursShort: 'Kurang dari sehari.',
  hoursLegend: (each, step, unit) => `${step === 1 ? 'Setiap titik adalah satu jam.' : `Setiap titik adalah ${each} jam.`} Oranye adalah satu ${unit === 'day' ? 'hari' : 'minggu'} penuh.`,
  onlyLine: (count, people) => [`Tak satu pun dari ${people} orang menonton `, count, ' film ini.'],
  fiveFew: 'Susah dibuat terkesan.',
  fiveMore: (count) => `+${count} lagi`,
  noRating: 'tanpa nilai',
  personNone: (count) => `${count} film. Tak satu pun kamu nilai.`,
  personCount: (count) => `${count} film.`,
  personBest: (count, rating) => `${count} film. Nilai tertinggimu: ${rating}/5.`,
  personOne: 'Kamu baru menonton satu filmnya.',
  personTwo: 'Kamu baru menonton dua filmnya.',
  you: 'kamu',
  people: (count) => `${count} orang`,
  middleLine: 'Separuh lebih lama, separuh lebih baru.',
  decade: (year) => `${String(year).slice(2)}an`,
  quietMonth: (month, count) => `Bulan paling sepi, ${month}: ${count}.`,
  month: (index) => ID_MONTHS[index - 1] || '',
  shortMonth: (index) => ID_SHORT[index - 1] || '',
  genreShare: (count, pct) => `${count} film, ${pct}% dari semua yang kamu tonton.`,
  reviewMeta: (words, chars, pct) => `${words} kata · rata-rata ${chars} karakter · ${pct}% bahasa Turki`,
  topWord: 'Kata yang paling sering kamu tulis',
  times: (count) => `${count} kali.`,
  noneYet: 'Belum ada.',
  noLine: 'Tidak ada kalimat pendek tahun ini.',
  twinShared: (count) => `${count} film yang sama`,
  twinFollow: 'Ikuti di Letterboxd',
  twinCore: 'Inti',
  twinWildcard: 'Joker',
  twinGift: 'Film hadiah',
  twinGiftLine: (rating) => `Dia memberi ${rating}★, tetapi kamu belum mencatatnya`,
  twinYou: 'Kamu',
  twinThem: 'Dia',
  twinOptOut: 'Keluar dari Film Twin',
  because: 'Karena',
  personas: {
    timeTraveller: { name: 'Jiwa Tua', line: 'Orang lain menonton yang baru keluar. Kamu kembali mencari yang bertahan.' },
    firstWeek: { name: 'Malam Pembukaan', line: 'Kamu sudah di kursi sementara yang lain masih membaca tentangnya.' },
    comfort: { name: 'Lagi?', line: 'Kamu tidak selesai dengan sebuah film hanya karena filmnya selesai.' },
    marathoner: { name: 'Tiket Seharian', line: 'Satu lagi? Buat kamu itu bukan pertanyaan.' },
    completionist: { name: 'Versi Sutradara', line: 'Kamu tidak sekadar suka sutradara. Kamu ikut pindah ke rumahnya.' },
    toughCrowd: { name: 'Sinefil', line: 'Film harus membuktikan diri padamu. Karena itu nilai bagusmu berarti.' },
    easyCrush: { name: 'Gampang Baper', line: 'Kamu masuk ingin menyukainya, dan hampir selalu jadi.' },
    writer: { name: 'Nggak Ada yang Minta', line: 'Kredit belum habis dan kamu sudah menulis.' },
    regular: { name: 'Langganan', line: 'Hari demi hari, kursi yang sama. Proyektor sudah kenal kamu.' },
    explorer: { name: 'Joker', line: 'Satu kebiasaan tidak cukup menjelaskanmu. Kamu pergi ke mana film bagus berada.' },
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
  askMonth: 'Bulan apa kamu paling banyak menonton film?',
  askDirector: 'Film siapa yang paling banyak kamu tonton?',
  right: 'Kamu kenal dirimu sendiri.',
  wrong: 'Kali ini tidak.',
  answer: (label) => `Jawabannya ${label}.`,
  skip: 'Lewati',
  filmsWord: 'film berbeda',
  status: {
        preparing: { kicker: '2026', title: 'Belum ada ringkasan 2026.', body: 'Belum ada ringkasan 2026 untuk nama pengguna ini. Gabung ke daftar tunggu dengan nama ini, dan kami kirim ringkasannya lewat email dalam beberapa hari.' },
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
    prepareCta: 'Gabung ke daftar',
    pause: 'Jeda',
    play: 'Putar',
    previous: 'Kartu sebelumnya',
    next: 'Kartu berikutnya',
  },
}

const FR: WrapCopy = {
  cover: 'Tout ce que tu as vu, dans l’ordre.',
  watches: 'visionnages',
  hoursLine: (days) => ['Soit ', `${days} jours`, ' d’affilée.'],
  hoursShort: 'Moins d’une journée.',
  hoursLegend: (each, step, unit) => `${step === 1 ? 'Chaque point est une heure.' : `Chaque point vaut ${each} heures.`} L’orange est ${unit === 'day' ? 'un jour entier' : 'une semaine entière'}.`,
  onlyLine: (count, people) => [`Personne parmi ${people} n’a vu ces `, count, ' films.'],
  fiveFew: 'Pas facile à convaincre.',
  fiveMore: (count) => `+${count} de plus`,
  noRating: 'pas noté',
  personNone: (count) => `${count} films. Tu n’en as noté aucun.`,
  personCount: (count) => `${count} films.`,
  personBest: (count, rating) => `${count} films. Ta meilleure note : ${rating}/5.`,
  personOne: 'Tu n’as vu qu’un de ses films.',
  personTwo: 'Tu n’as vu que deux de ses films.',
  you: 'toi',
  people: (count) => `${count} personnes`,
  middleLine: 'Moitié plus anciens, moitié plus récents.',
  decade: (year) => `${String(year).slice(2)}s`,
  quietMonth: (month, count) => `Mois le plus calme, ${month} : ${count}.`,
  month: (index) => FR_MONTHS[index - 1] || '',
  shortMonth: (index) => FR_SHORT[index - 1] || '',
  genreShare: (count, pct) => `${count} ${count === 1 ? 'film' : 'films'}, ${pct}% de tout ce que tu as vu.`,
  reviewMeta: (words, chars, pct) => `${words} mots · ${chars} caractères en moyenne · ${pct}% en turc`,
  topWord: 'Le mot que tu as le plus écrit',
  times: (count) => `${count} fois.`,
  noneYet: 'Pas encore.',
  noLine: 'Pas de petite phrase cette année.',
  twinShared: (count) => `${count} films en commun`,
  twinFollow: 'Suivre sur Letterboxd',
  twinCore: 'Central',
  twinWildcard: 'Joker',
  twinGift: 'Film cadeau',
  twinGiftLine: (rating) => `A mis ${rating}★, et toi, tu ne l’as pas encore noté`,
  twinYou: 'Toi',
  twinThem: 'L’autre',
  twinOptOut: 'Quitter Film Twin',
  because: 'Parce que',
  personas: {
    timeTraveller: { name: 'Vieille Âme', line: 'Les autres ont vu ce qui sortait. Toi, tu es retourné chercher ce qui reste.' },
    firstWeek: { name: 'Soir de Première', line: 'Tu étais déjà en salle pendant que les autres lisaient encore dessus.' },
    comfort: { name: 'Encore ?', line: 'Tu ne quittes pas un film juste parce qu’il est fini.' },
    marathoner: { name: 'Pass Journée', line: 'Encore un ? Pour toi, ce n’était jamais une question.' },
    completionist: { name: 'Version du Réalisateur', line: 'Tu n’aimes pas un réalisateur : tu emménages chez lui.' },
    toughCrowd: { name: 'Cinéphile', line: 'Les films doivent mériter ta note. C’est pour ça qu’une bonne note de toi compte.' },
    easyCrush: { name: 'Cœur d’artichaut', line: 'Tu entres en voulant aimer, et la plupart du temps tu aimes.' },
    writer: { name: 'Personne n’a demandé', line: 'Le générique défile et tu écris déjà.' },
    regular: { name: 'Habitué', line: 'Jour après jour, même fauteuil. Le projecteur te connaît.' },
    explorer: { name: 'Joker', line: 'Aucune habitude ne t’explique. Tu vas là où il y a un bon film.' },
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
  askMonth: 'Quel mois as-tu vu le plus de films ?',
  askDirector: 'De qui as-tu vu le plus de films ?',
  right: 'Tu te connais bien.',
  wrong: 'Pas cette fois.',
  answer: (label) => `C’était ${label}.`,
  skip: 'Passer',
  filmsWord: 'films différents',
  status: {
        preparing: { kicker: '2026', title: 'Pas encore de bilan 2026.', body: 'Il n’y a pas encore de bilan 2026 pour ce nom d’utilisateur. Inscris-toi sur la liste avec ce nom et nous t’envoyons le bilan par e-mail d’ici quelques jours.' },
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
    prepareCta: 'Rejoindre la liste',
    pause: 'Pause',
    play: 'Lire',
    previous: 'Carte précédente',
    next: 'Carte suivante',
  },
}

const ZH: WrapCopy = {
  cover: '你今年看過的一切，依序呈現。',
  watches: '觀影次數',
  hoursLine: (days) => ['相當於不間斷 ', `${days} 天`, '。'],
  hoursShort: '不到一天。',
  hoursLegend: (each, step, unit) => `${step === 1 ? '每個點是一小時。' : `每個點是 ${each} 小時。`}橘色是完整的一${unit === 'day' ? '天' : '週'}。`,
  onlyLine: (count, people) => [`${people} 人當中，沒有人看過這 `, count, ' 部片。'],
  fiveFew: '很難取悅。',
  fiveMore: (count) => `還有 ${count} 部`,
  noRating: '未評分',
  personNone: (count) => `${count} 部片，你都沒有評分。`,
  personCount: (count) => `${count} 部片。`,
  personBest: (count, rating) => `${count} 部片。你給的最高分：${rating}/5。`,
  personOne: '你只看過對方的一部片。',
  personTwo: '你只看過對方的兩部片。',
  you: '你',
  people: (count) => `${count} 人`,
  middleLine: '一半更早，一半更新。',
  decade: (year) => `${String(year).slice(2)} 年代`,
  quietMonth: (month, count) => `最安靜的月份 ${month}：${count}。`,
  month: (index) => ZH_MONTHS[index - 1] || '',
  shortMonth: (index) => ZH_SHORT[index - 1] || '',
  genreShare: (count, pct) => `${count} 部片，占你看過全部的 ${pct}%。`,
  reviewMeta: (words, chars, pct) => `${words} 字 · 平均 ${chars} 字元 · ${pct}% 土耳其文`,
  topWord: '你最常寫的字',
  times: (count) => `${count} 次。`,
  noneYet: '還沒有。',
  noLine: '今年沒有短句。',
  twinShared: (count) => `${count} 部共同片`,
  twinFollow: '在 Letterboxd 追蹤',
  twinCore: '核心',
  twinWildcard: '驚喜',
  twinGift: '禮物片',
  twinGiftLine: (rating) => `對方給了 ${rating}★，你還沒記錄`,
  twinYou: '你',
  twinThem: '對方',
  twinOptOut: '退出 Film Twin',
  because: '因為',
  personas: {
    timeTraveller: { name: '老靈魂', line: '大家都在看新片。你回頭去找留下來的。' },
    firstWeek: { name: '首映夜', line: '別人還在讀介紹，你已經坐在位子上了。' },
    comfort: { name: '又來了？', line: '片子結束了，你卻還沒跟它道別。' },
    marathoner: { name: '一日通行證', line: '再一部？對你來說從來不是問題。' },
    completionist: { name: '導演剪輯版', line: '你不只是喜歡一個導演，你直接搬去住。' },
    toughCrowd: { name: '影癡', line: '片子得先證明自己。所以你的好評才有分量。' },
    easyCrush: { name: '見一個愛一個', line: '你帶著想喜歡的心情進場，大多數時候也真的喜歡。' },
    writer: { name: '沒人問你', line: '片尾名單還在跑，你已經開始寫。' },
    regular: { name: '常客', line: '一天又一天，同一個位子。放映機都認得你。' },
    explorer: { name: '鬼牌', line: '沒有一種習慣能解釋你。好片在哪，你就去哪。' },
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
  askMonth: '哪一個月你看最多電影？',
  askDirector: '你看最多誰的電影？',
  right: '你很了解自己。',
  wrong: '這次沒猜到。',
  answer: (label) => `答案是 ${label}。`,
  skip: '跳過',
  filmsWord: '不同電影',
  status: {
        preparing: { kicker: '2026', title: '還沒有 2026 回顧。', body: '這個使用者名稱還沒有 2026 回顧。用這個名稱加入名單，我們會在幾天內把回顧寄到你的信箱。' },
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
    prepareCta: '加入名單',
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

/** 0 is Monday. */
export function wrapWeekday(locale: WrapLocale, day: number, style: 'long' | 'short' = 'long'): string {
  // 5 January 2026 is a Monday.
  return new Intl.DateTimeFormat(WRAP_TAGS[locale], { weekday: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 5 + day)))
}
