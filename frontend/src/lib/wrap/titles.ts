import type { WrapLocale } from './locale'

/**
 * The big slanted titles, and the words for the cards you can touch.
 * A title says the whole fact. One line per `\n`; a line that starts with `#` is
 * the huge one; `*word*` takes the card's colour.
 */
export type WrapTitles = {
  count: (n: string) => string
  countLine: (days: string) => string
  percentile: (pct: string) => string
  hours: (n: string) => string
  hoursAtLeast: (n: string) => string
  only: (people: string, count: number) => string
  five: (n: string, count: number) => string
  oneIn: (n: number) => string
  actor: (name: string, count: number) => string
  director: (name: string, count: number) => string
  loved: string
  missed: string
  middle: (year: string) => string
  shared: (n: string, count: number) => string
  ends: string
  endsHint: string
  endsAt: (day: string, at: string, total: string) => string
  first: string
  last: string
  streak: (n: string) => string
  streakLine: (films: string) => string
  streakMonths: (months: string) => string
  week: (day: string) => string
  weekDay: (day: string, films: number) => string
  weekHint: string
  weekMore: string
  months: (month: string) => string
  longest: (n: string) => string
  hearts: (n: string, count: number) => string
  genre: (name: string) => string
  reviews: (n: string, count: number) => string
  repeated: (word: string, n: string) => string
  quote: string
  spotlight: (name: string, n: string) => string
  twin: (user: string) => string
  club: (club: string) => string
  clubName: string
  clubNext: (left: string, club: string) => string
  clubTop: string
  clubHint: string
  clubFlip: string
  clubRoad: string
  films: (n: string, count: number) => string
  watches: (n: string, count: number) => string
  youAre: string
  movieType: (user: string) => string
  crown: string
  crownHint: string
  crownPick: (film: string) => string
  /** The small word between two film titles; never inflects a title. */
  verdict: string
  share: {
    design: string
    color: string
    designs: Record<'orbs' | 'crown' | 'picks' | 'mosaic' | 'lineup' | 'calendar' | 'filmstrip' | 'type', string>
    colors: Record<'night' | 'orange' | 'green' | 'blue' | 'paper', string>
    swap: string
    again: string
    people: string
    actors: string
    directors: string
    noCredits: string
    /** Shown after an export. es, pt, id, fr and zh need a native reader. */
    posterMissing: string
  }
}

const EN: WrapTitles = {
  count: (n) => `You watched\n#*${n}*`,
  countLine: (days) => `unique films, on ${days} different days.`,
  percentile: (pct) => `You watched more than\n#*${pct}%*\nof everyone here`,
  hours: (n) => `You spent\n#*${n}*\nhours watching`,
  hoursAtLeast: (n) => `You spent\n#*at least ${n}*\nhours watching`,
  only: (people, count) => `None of *${people}* people saw\n#*${count === 1 ? 'this film' : `these ${count}`}*`,
  five: (n, count) => `*${n} ${count === 1 ? 'film' : 'films'}*\ngot your 5 stars`,
  oneIn: (n) => `That’s 1 in every ${n}.`,
  actor: (name, count) => `You saw\n*${name}*\nin ${count} ${count === 1 ? 'film' : 'films'}`,
  director: (name, count) => `You watched ${count} ${count === 1 ? 'film' : 'films'} by\n*${name}*`,
  loved: 'You *loved* it more\nthan everyone else',
  missed: 'Everyone loved it.\nYou *didn’t*',
  middle: (year) => `Your taste\nlives in\n#*${year}*`,
  shared: (n, count) => `*${n} ${count === 1 ? 'film' : 'films'}*\nsomeone else saw too`,
  ends: 'Your *first* film\nand your *last*',
  endsHint: 'Drag the films to go through your year',
  endsAt: (day, at, total) => `${day} · log ${at} of ${total}`,
  first: 'First',
  last: 'Last',
  streak: (n) => `#*${n}*\ndays in a row`,
  streakLine: (films) => `${films} watches, not one night off.`,
  streakMonths: (months) => `In ${months}`,
  week: (day) => `*${day}*\nis movie night`,
  weekDay: (day, films) => `*${films}* ${films === 1 ? 'watch' : 'watches'} on ${day}s`,
  weekHint: 'Tap a day to see its films',
  weekMore: 'Best rated first. Swipe for more',
  months: (month) => `#*${month}*\nwas your month`,
  longest: (n) => `Your longest film ran\n#*${n}*\nminutes`,
  hearts: (n, count) => `You liked\n#*${n}*\n${count === 1 ? 'film' : 'films'}`,
  genre: (name) => `You kept going back to\n#*${name}*`,
  reviews: (n, count) => `You wrote\n#*${n}*\n${count === 1 ? 'review' : 'reviews'}`,
  repeated: (word, n) => `You repeated\n*${word}*\n#*${n}* times`,
  quote: 'Your *line*\nof the year',
  spotlight: (name, n) => `You watched\n*${name}*\n${n} times`,
  twin: (user) => `Your film twin is\n*@${user}*`,
  club: (club) => `You’re in the\n*${club}* movie club`,
  clubName: 'Movie club',
  clubNext: (left, club) => `${left} more to the ${club} club.`,
  clubTop: 'There is no bigger club.',
  clubHint: 'Tap the card to turn it over',
  clubFlip: 'Turn the movie club card over',
  clubRoad: 'Your road to',
  films: (n, count) => `${n} ${count === 1 ? 'film' : 'films'}`,
  watches: (n, count) => `${n} ${count === 1 ? 'watch' : 'watches'}`,
  youAre: 'You are…',
  movieType: (user) => `@${user}’s movie type`,
  crown: '*Crown* your film\nof the year',
  crownHint: 'Tap one to crown it.',
  crownPick: (film) => `Crown ${film}`,
  verdict: 'beats',
  share: {
    design: 'Design',
    color: 'Color',
    designs: { orbs: 'Orbs', crown: 'Crown', picks: 'Picks', mosaic: 'Mosaic', lineup: 'Line-up', calendar: 'Calendar', filmstrip: 'Filmstrip', type: 'Type' },
    colors: { night: 'Night', orange: 'Orange', green: 'Green', blue: 'Blue', paper: 'Paper' },
    swap: 'Change film',
    again: 'Play again',
    people: 'Favorites',
    actors: 'Actor / Actress',
    directors: 'Director',
    noCredits: 'No credits in this diary.',
    posterMissing: 'A poster is missing from this image. Try again.',
  },
}

const TR: WrapTitles = {
  count: (n) => `Bu yıl tam\n#*${n}*`,
  countLine: (days) => `farklı film, ${days} ayrı günde.`,
  percentile: (pct) => `Senden az izleyenler\n#*%${pct}*`,
  hours: (n) => `Film izleyerek geçen\n#*${n}*\nsaat`,
  hoursAtLeast: (n) => `En az\n#*${n}*\nsaat film izledin`,
  only: (people, count) => `*${people}* kişiden hiçbiri\n#*${count === 1 ? 'bu filmi' : `bu ${count} filmi`}*\nizlemedi`,
  five: (n) => `*${n} filme*\n5 yıldız verdin`,
  oneIn: (n) => `Her ${n} filmden biri.`,
  actor: (name, count) => `*${name}*\n${count} filmde karşındaydı`,
  director: (name, count) => `*${name}*\n${count} filmini izledin`,
  loved: 'Herkesten çok\n*sen* sevdin',
  missed: 'Herkes sevdi.\n*Sen* sevmedin',
  middle: (year) => `Zevkinin tam ortası\n#*${year}*`,
  shared: (n) => `*${n} filmi*\nbaşkası da izledi`,
  ends: '*İlk* filmin\nve *son* filmin',
  endsHint: 'Filmleri kaydır, yılını baştan gez',
  endsAt: (day, at, total) => `${day} · ${total} kayıttan ${at}.`,
  first: 'İlk',
  last: 'Son',
  streak: (n) => `#*${n}*\ngün üst üste`,
  streakLine: (films) => `${films} izleme. Tek gece boş geçmedi.`,
  streakMonths: (months) => `${months} ayında`,
  week: (day) => `*${day}*\nfilm gecen`,
  weekDay: (day, films) => `${day}: *${films}* izleme`,
  weekHint: 'Bir güne dokun, filmlerini gör',
  weekMore: 'En yüksek puandan başlar. Kaydır',
  months: (month) => `#*${month}*\nsenin ayındı`,
  longest: (n) => `En uzun filmin\n#*${n}*\ndakika`,
  hearts: (n) => `Kalp bıraktın\n#*${n}*\nfilme`,
  genre: (name) => `Dönüp dolaşıp geldin\n#*${name}*`,
  reviews: (n) => `Bu yıl yazdığın\n#*${n}*\ninceleme`,
  repeated: (word, n) => `Bu kelimeyi\n*${word}*\n#*${n}* kez yazdın`,
  quote: 'Yılın *cümlesi*\nsenden',
  spotlight: (name, n) => `*${name}*\nbu yıl ${n} kez\nkarşındaydı`,
  twin: (user) => `Film ikizin\n*@${user}*`,
  club: (club) => `*${club}* film\nkulübündesin`,
  clubName: 'Film kulübü',
  clubNext: (left, club) => `${club} kulübüne ${left} film kaldı.`,
  clubTop: 'Bundan büyük kulüp yok.',
  clubHint: 'Çevirmek için karta dokun',
  clubFlip: 'Film kulübü kartını çevir',
  clubRoad: 'Buraya kadarki yolun',
  films: (n) => `${n} film`,
  watches: (n) => `${n} izleme`,
  youAre: 'Sen…',
  movieType: (user) => `@${user}, film tipin`,
  crown: 'Yılın filmine\n*tacını* tak',
  crownHint: 'Birine dokun, taç onun olsun.',
  crownPick: (film) => `Tacı ver: ${film}`,
  verdict: 'kazandı',
  share: {
    design: 'Tasarım',
    color: 'Renk',
    designs: { orbs: 'Küre', crown: 'Taç', picks: 'Seçimler', mosaic: 'Mozaik', lineup: 'Festival', calendar: 'Takvim', filmstrip: 'Film şeridi', type: 'Tip' },
    colors: { night: 'Gece', orange: 'Turuncu', green: 'Yeşil', blue: 'Mavi', paper: 'Kâğıt' },
    swap: 'Filmi değiştir',
    again: 'Baştan izle',
    people: 'Favoriler',
    actors: 'Oyuncu',
    directors: 'Yönetmen',
    noCredits: 'Bu güncele göre kredi yok.',
    posterMissing: 'Bu görselde bir afiş eksik. Tekrar dene.',
  },
}

const ES: WrapTitles = {
  count: (n) => `Viste\n#*${n}*`,
  countLine: (days) => `películas distintas, en ${days} días distintos.`,
  percentile: (pct) => `Viste más que el\n#*${pct}%*\nde la gente`,
  hours: (n) => `Pasaste\n#*${n}*\nhoras viendo cine`,
  hoursAtLeast: (n) => `Pasaste\n#*al menos ${n}*\nhoras viendo cine`,
  only: (people, count) => `Ninguna de *${people}* personas\nvio *${count === 1 ? 'esta película' : `estas ${count}`}*`,
  five: (n, count) => `*${n} ${count === 1 ? 'película' : 'películas'}*\ncon tus 5 estrellas`,
  oneIn: (n) => `Es 1 de cada ${n}.`,
  actor: (name, count) => `Viste a\n*${name}*\nen ${count} ${count === 1 ? 'película' : 'películas'}`,
  director: (name, count) => `Viste ${count} ${count === 1 ? 'película' : 'películas'} de\n*${name}*`,
  loved: 'Te *gustó* más\nque a nadie',
  missed: 'A todos les encantó.\nA ti *no*',
  middle: (year) => `Tu gusto\nvive en\n#*${year}*`,
  shared: (n, count) => `*${n} ${count === 1 ? 'película' : 'películas'}*\nque alguien más vio`,
  ends: 'Tu *primera* película\ny la *última*',
  endsHint: 'Arrastra las películas y recorre tu año',
  endsAt: (day, at, total) => `${day} · registro ${at} de ${total}`,
  first: 'Primera',
  last: 'Última',
  streak: (n) => `#*${n}*\ndías seguidos`,
  streakLine: (films) => `${films} visionados, ni una noche libre.`,
  streakMonths: (months) => `En ${months}`,
  week: (day) => `*${day}*:\nnoche de cine`,
  weekDay: (day, films) => `*${films}* ${films === 1 ? 'visionado' : 'visionados'} en ${day}`,
  weekHint: 'Toca un día para ver sus películas',
  weekMore: 'Primero las mejor puntuadas. Desliza',
  months: (month) => `#*${month}*\nfue tu mes`,
  longest: (n) => `Tu película más larga\n#*${n}*\nminutos`,
  hearts: (n, count) => `Te gustaron\n#*${n}*\n${count === 1 ? 'película' : 'películas'}`,
  genre: (name) => `Siempre volvías a\n#*${name}*`,
  reviews: (n, count) => `Escribiste\n#*${n}*\n${count === 1 ? 'reseña' : 'reseñas'}`,
  repeated: (word, n) => `Repetiste\n*${word}*\n#*${n}* veces`,
  quote: 'Tu *frase*\ndel año',
  spotlight: (name, n) => `Viste a\n*${name}*\n${n} veces`,
  twin: (user) => `Tu gemelo de cine es\n*@${user}*`,
  club: (club) => `Estás en el club\nde *${club}* películas`,
  clubName: 'Club de cine',
  clubNext: (left, club) => `Te faltan ${left} para el club ${club}.`,
  clubTop: 'No hay un club más grande.',
  clubHint: 'Toca la tarjeta para darle la vuelta',
  clubFlip: 'Dar la vuelta a la tarjeta del club',
  clubRoad: 'Tu camino hasta',
  films: (n, count) => `${n} ${count === 1 ? 'película' : 'películas'}`,
  watches: (n, count) => `${n} ${count === 1 ? 'visionado' : 'visionados'}`,
  youAre: 'Eres…',
  movieType: (user) => `El tipo de cine de @${user}`,
  crown: '*Corona* tu película\ndel año',
  crownHint: 'Toca una para coronarla.',
  crownPick: (film) => `Coronar ${film}`,
  verdict: 'vence a',
  share: {
    design: 'Diseño',
    color: 'Color',
    designs: { orbs: 'Orbes', crown: 'Corona', picks: 'Favoritas', mosaic: 'Mosaico', lineup: 'Cartel', calendar: 'Calendario', filmstrip: 'Tira de película', type: 'Tipo' },
    colors: { night: 'Noche', orange: 'Naranja', green: 'Verde', blue: 'Azul', paper: 'Papel' },
    swap: 'Cambiar película',
    again: 'Ver otra vez',
    people: 'Favoritos',
    actors: 'Actor / Actriz',
    directors: 'Dirección',
    noCredits: 'No hay créditos en este diario.',
    posterMissing: 'Falta un póster en esta imagen. Inténtalo de nuevo.',
  },
}

const PT: WrapTitles = {
  count: (n) => `Você viu\n#*${n}*`,
  countLine: (days) => `filmes diferentes, em ${days} dias diferentes.`,
  percentile: (pct) => `Você viu mais que\n#*${pct}%*\ndas pessoas`,
  hours: (n) => `Você passou\n#*${n}*\nhoras vendo filmes`,
  hoursAtLeast: (n) => `Você passou\n#*pelo menos ${n}*\nhoras vendo filmes`,
  only: (people, count) => `Ninguém entre *${people}* pessoas\nviu *${count === 1 ? 'este filme' : `estes ${count}`}*`,
  five: (n, count) => `*${n} ${count === 1 ? 'filme' : 'filmes'}*\ncom suas 5 estrelas`,
  oneIn: (n) => `É 1 a cada ${n}.`,
  actor: (name, count) => `Você viu\n*${name}*\nem ${count} ${count === 1 ? 'filme' : 'filmes'}`,
  director: (name, count) => `Você viu ${count} ${count === 1 ? 'filme' : 'filmes'} de\n*${name}*`,
  loved: 'Você *amou* mais\nque todo mundo',
  missed: 'Todo mundo amou.\nVocê *não*',
  middle: (year) => `Seu gosto\nmora em\n#*${year}*`,
  shared: (n, count) => `*${n} ${count === 1 ? 'filme' : 'filmes'}*\nque mais alguém viu`,
  ends: 'Seu *primeiro* filme\ne o *último*',
  endsHint: 'Arraste os filmes e percorra seu ano',
  endsAt: (day, at, total) => `${day} · registro ${at} de ${total}`,
  first: 'Primeiro',
  last: 'Último',
  streak: (n) => `#*${n}*\ndias seguidos`,
  streakLine: (films) => `${films} sessões, nenhuma noite de folga.`,
  streakMonths: (months) => `Em ${months}`,
  week: (day) => `*${day}*:\nnoite de cinema`,
  weekDay: (day, films) => `*${films}* ${films === 1 ? 'sessão' : 'sessões'}: ${day}`,
  weekHint: 'Toque em um dia para ver os filmes',
  weekMore: 'Mais bem avaliados primeiro. Deslize',
  months: (month) => `#*${month}*\nfoi o seu mês`,
  longest: (n) => `Seu filme mais longo\n#*${n}*\nminutos`,
  hearts: (n, count) => `Você curtiu\n#*${n}*\n${count === 1 ? 'filme' : 'filmes'}`,
  genre: (name) => `Você sempre voltava para\n#*${name}*`,
  reviews: (n, count) => `Você escreveu\n#*${n}*\n${count === 1 ? 'crítica' : 'críticas'}`,
  repeated: (word, n) => `Você repetiu\n*${word}*\n#*${n}* vezes`,
  quote: 'Sua *frase*\ndo ano',
  spotlight: (name, n) => `Você viu\n*${name}*\n${n} vezes`,
  twin: (user) => `Seu gêmeo de cinema é\n*@${user}*`,
  club: (club) => `Você está no clube\ndos *${club}* filmes`,
  clubName: 'Clube do filme',
  clubNext: (left, club) => `Faltam ${left} para o clube ${club}.`,
  clubTop: 'Não existe clube maior.',
  clubHint: 'Toque no cartão para virar',
  clubFlip: 'Virar o cartão do clube',
  clubRoad: 'Seu caminho até',
  films: (n, count) => `${n} ${count === 1 ? 'filme' : 'filmes'}`,
  watches: (n, count) => `${n} ${count === 1 ? 'sessão' : 'sessões'}`,
  youAre: 'Você é…',
  movieType: (user) => `O tipo de filme de @${user}`,
  crown: '*Coroe* o seu filme\ndo ano',
  crownHint: 'Toque em um para coroar.',
  crownPick: (film) => `Coroar ${film}`,
  verdict: 'vence',
  share: {
    design: 'Design',
    color: 'Cor',
    designs: { orbs: 'Orbes', crown: 'Coroa', picks: 'Favoritas', mosaic: 'Mosaico', lineup: 'Festival', calendar: 'Calendário', filmstrip: 'Tira de filme', type: 'Tipo' },
    colors: { night: 'Noite', orange: 'Laranja', green: 'Verde', blue: 'Azul', paper: 'Papel' },
    swap: 'Trocar filme',
    again: 'Ver de novo',
    people: 'Favoritos',
    actors: 'Ator / Atriz',
    directors: 'Direção',
    noCredits: 'Sem créditos neste diário.',
    posterMissing: 'Falta um pôster nesta imagem. Tente de novo.',
  },
}

const ID: WrapTitles = {
  count: (n) => `Kamu menonton\n#*${n}*`,
  countLine: (days) => `film berbeda, dalam ${days} hari berbeda.`,
  percentile: (pct) => `Kamu menonton lebih dari\n#*${pct}%*\norang di sini`,
  hours: (n) => `Kamu menonton selama\n#*${n}*\njam`,
  hoursAtLeast: (n) => `Kamu menonton setidaknya\n#*${n}*\njam`,
  only: (people, count) => `Tak satu pun dari *${people}* orang\nmenonton *${count === 1 ? 'film ini' : `${count} film ini`}*`,
  five: (n) => `*${n} film*\ndapat 5 bintangmu`,
  oneIn: (n) => `Itu 1 dari setiap ${n}.`,
  actor: (name, count) => `Kamu melihat\n*${name}*\ndi ${count} film`,
  director: (name, count) => `Kamu menonton ${count} film\n*${name}*`,
  loved: 'Kamu lebih *suka*\ndari semua orang',
  missed: 'Semua orang suka.\nKamu *tidak*',
  middle: (year) => `Seleramu\ntinggal di\n#*${year}*`,
  shared: (n) => `*${n} film*\njuga ditonton orang lain`,
  ends: 'Film *pertamamu*\ndan *terakhirmu*',
  endsHint: 'Geser filmnya untuk menelusuri tahunmu',
  endsAt: (day, at, total) => `${day} · catatan ${at} dari ${total}`,
  first: 'Pertama',
  last: 'Terakhir',
  streak: (n) => `#*${n}*\nhari berturut-turut`,
  streakLine: (films) => `${films} tontonan, tanpa libur semalam pun.`,
  streakMonths: (months) => `Pada ${months}`,
  week: (day) => `*${day}*\nmalam filmmu`,
  weekDay: (day, films) => `*${films}* tontonan di hari ${day}`,
  weekHint: 'Ketuk satu hari untuk melihat filmnya',
  weekMore: 'Nilai tertinggi dulu. Geser',
  months: (month) => `#*${month}*\nadalah bulanmu`,
  longest: (n) => `Film terpanjangmu\n#*${n}*\nmenit`,
  hearts: (n) => `Kamu menyukai\n#*${n}*\nfilm`,
  genre: (name) => `Kamu selalu kembali ke\n#*${name}*`,
  reviews: (n) => `Kamu menulis\n#*${n}*\nulasan`,
  repeated: (word, n) => `Kamu menulis\n*${word}*\n#*${n}* kali`,
  quote: '*Kalimatmu*\ntahun ini',
  spotlight: (name, n) => `Kamu menonton\n*${name}*\n${n} kali`,
  twin: (user) => `Kembaran filmmu\n*@${user}*`,
  club: (club) => `Kamu masuk\nklub *${club}* film`,
  clubName: 'Klub film',
  clubNext: (left, club) => `${left} film lagi ke klub ${club}.`,
  clubTop: 'Tidak ada klub yang lebih besar.',
  clubHint: 'Ketuk kartu untuk membaliknya',
  clubFlip: 'Balik kartu klub film',
  clubRoad: 'Jalanmu ke',
  films: (n) => `${n} film`,
  watches: (n) => `${n} tontonan`,
  youAre: 'Kamu…',
  movieType: (user) => `Tipe film @${user}`,
  crown: '*Mahkotai* film\nterbaikmu tahun ini',
  crownHint: 'Ketuk satu untuk dimahkotai.',
  crownPick: (film) => `Mahkotai ${film}`,
  verdict: 'mengalahkan',
  share: {
    design: 'Desain',
    color: 'Warna',
    designs: { orbs: 'Bola', crown: 'Juara', picks: 'Pilihan', mosaic: 'Mosaik', lineup: 'Festival', calendar: 'Kalender', filmstrip: 'Strip film', type: 'Tipe' },
    colors: { night: 'Malam', orange: 'Oranye', green: 'Hijau', blue: 'Biru', paper: 'Kertas' },
    swap: 'Ganti film',
    again: 'Putar lagi',
    people: 'Favorit',
    actors: 'Aktor / Aktris',
    directors: 'Sutradara',
    noCredits: 'Tidak ada kredit di buku harian ini.',
    posterMissing: 'Ada poster yang hilang di gambar ini. Coba lagi.',
  },
}

const FR: WrapTitles = {
  count: (n) => `Tu as vu\n#*${n}*`,
  countLine: (days) => `films différents, sur ${days} jours différents.`,
  percentile: (pct) => `Tu en as vu plus que\n#*${pct} %*\ndes gens ici`,
  hours: (n) => `Tu as passé\n#*${n}*\nheures devant des films`,
  hoursAtLeast: (n) => `Tu as passé\n#*au moins ${n}*\nheures devant des films`,
  only: (people, count) => `Aucun des *${people}* membres\nn’a vu *${count === 1 ? 'ce film' : `ces ${count}`}*`,
  five: (n, count) => `*${n} ${count === 1 ? 'film' : 'films'}*\navec tes 5 étoiles`,
  oneIn: (n) => `Soit 1 sur ${n}.`,
  actor: (name, count) => `Tu as vu\n*${name}*\ndans ${count} ${count === 1 ? 'film' : 'films'}`,
  director: (name, count) => `Tu as vu ${count} ${count === 1 ? 'film' : 'films'} de\n*${name}*`,
  loved: 'Tu l’as *aimé* plus\nque tout le monde',
  missed: 'Tout le monde a aimé.\nToi, *non*',
  middle: (year) => `Tes goûts\nvivent en\n#*${year}*`,
  shared: (n, count) => `*${n} ${count === 1 ? 'film' : 'films'}*\nqu’un autre a vu${count === 1 ? '' : 's'} aussi`,
  ends: 'Ton *premier* film\net ton *dernier*',
  endsHint: 'Fais glisser les films pour revoir ton année',
  endsAt: (day, at, total) => `${day} · entrée ${at} sur ${total}`,
  first: 'Premier',
  last: 'Dernier',
  streak: (n) => `#*${n}*\njours d’affilée`,
  streakLine: (films) => `${films} visionnages, pas un soir de repos.`,
  streakMonths: (months) => `En ${months}`,
  week: (day) => `*${day}*,\nc’est soirée ciné`,
  weekDay: (day, films) => `*${films}* ${films === 1 ? 'visionnage' : 'visionnages'} le ${day}`,
  weekHint: 'Touche un jour pour voir ses films',
  weekMore: 'Les mieux notés d’abord. Fais glisser',
  months: (month) => `#*${month}*\nétait ton mois`,
  longest: (n) => `Ton film le plus long\n#*${n}*\nminutes`,
  hearts: (n, count) => `Tu as aimé\n#*${n}*\n${count === 1 ? 'film' : 'films'}`,
  genre: (name) => `Tu revenais toujours à\n#*${name}*`,
  reviews: (n, count) => `Tu as écrit\n#*${n}*\n${count === 1 ? 'critique' : 'critiques'}`,
  repeated: (word, n) => `Tu as répété\n*${word}*\n#*${n}* fois`,
  quote: 'Ta *phrase*\nde l’année',
  spotlight: (name, n) => `Tu as vu\n*${name}*\n${n} fois`,
  twin: (user) => `Ton jumeau de cinéma\n*@${user}*`,
  club: (club) => `Tu es au club\ndes *${club}* films`,
  clubName: 'Ciné-club',
  clubNext: (left, club) => `Encore ${left} pour le club ${club}.`,
  clubTop: 'Il n’y a pas de plus grand club.',
  clubHint: 'Touche la carte pour la retourner',
  clubFlip: 'Retourner la carte du ciné-club',
  clubRoad: 'Ton chemin vers',
  films: (n, count) => `${n} ${count === 1 ? 'film' : 'films'}`,
  watches: (n, count) => `${n} ${count === 1 ? 'visionnage' : 'visionnages'}`,
  youAre: 'Tu es…',
  movieType: (user) => `Le profil ciné de @${user}`,
  crown: '*Couronne* ton film\nde l’année',
  crownHint: 'Touche un film pour le couronner.',
  crownPick: (film) => `Couronner ${film}`,
  verdict: 'bat',
  share: {
    design: 'Modèle',
    color: 'Couleur',
    designs: { orbs: 'Orbes', crown: 'Sacre', picks: 'Choix', mosaic: 'Mosaïque', lineup: 'Affiche', calendar: 'Calendrier', filmstrip: 'Pellicule', type: 'Profil' },
    colors: { night: 'Nuit', orange: 'Orange', green: 'Vert', blue: 'Bleu', paper: 'Papier' },
    swap: 'Changer de film',
    again: 'Revoir',
    people: 'Favoris',
    actors: 'Acteur / Actrice',
    directors: 'Réalisation',
    noCredits: 'Aucun crédit dans ce journal.',
    posterMissing: 'Il manque une affiche sur cette image. Réessaie.',
  },
}

const ZH: WrapTitles = {
  count: (n) => `你今年看了\n#*${n}*`,
  countLine: (days) => `部不重複的電影，分布在 ${days} 個日子。`,
  percentile: (pct) => `你看得比\n#*${pct}%*\n的人還多`,
  hours: (n) => `你看電影花了\n#*${n}*\n小時`,
  hoursAtLeast: (n) => `你看電影至少花了\n#*${n}*\n小時`,
  only: (people, count) => `*${people}* 人中沒有人看過\n#*${count === 1 ? '這部電影' : `這 ${count} 部電影`}*`,
  five: (n) => `*${n} 部電影*\n拿到你的五星`,
  oneIn: (n) => `每 ${n} 部才有 1 部。`,
  actor: (name, count) => `你在 ${count} 部電影裡\n看見 *${name}*`,
  director: (name, count) => `你看了 ${count} 部\n*${name}*`,
  loved: '你比所有人\n都更*喜歡*它',
  missed: '大家都喜歡，\n你*沒有*',
  middle: (year) => `你的品味\n住在\n#*${year}*`,
  shared: (n) => `*${n} 部電影*\n別人也看過`,
  ends: '你的*第一部*\n和*最後一部*',
  endsHint: '拖曳電影，走過你的一年',
  endsAt: (day, at, total) => `${day} · 第 ${at} 筆，共 ${total} 筆`,
  first: '第一部',
  last: '最後一部',
  streak: (n) => `#*${n}*\n天連續看片`,
  streakLine: (films) => `${films} 次觀看，一晚都沒停。`,
  streakMonths: (months) => `${months}期間`,
  week: (day) => `*${day}*\n是你的電影夜`,
  weekDay: (day, films) => `${day}：*${films}* 次觀看`,
  weekHint: '點一天，看看那天的電影',
  weekMore: '評分最高的在前，滑動看更多',
  months: (month) => `#*${month}*\n是你的月份`,
  longest: (n) => `你最長的一部\n#*${n}*\n分鐘`,
  hearts: (n) => `你喜歡了\n#*${n}*\n部電影`,
  genre: (name) => `你總是回到\n#*${name}*`,
  reviews: (n) => `你寫了\n#*${n}*\n篇評論`,
  repeated: (word, n) => `你重複寫了\n*${word}*\n#*${n}* 次`,
  quote: '你的*年度*\n一句話',
  spotlight: (name, n) => `你看了\n*${name}*\n${n} 次`,
  twin: (user) => `你的電影雙胞胎\n*@${user}*`,
  club: (club) => `你加入了\n*${club}* 電影俱樂部`,
  clubName: '電影俱樂部',
  clubNext: (left, club) => `再看 ${left} 部就到 ${club} 俱樂部。`,
  clubTop: '沒有更大的俱樂部了。',
  clubHint: '點一下卡片翻面',
  clubFlip: '翻轉電影俱樂部卡片',
  clubRoad: '你的旅程，到',
  films: (n) => `${n} 部電影`,
  watches: (n) => `${n} 次觀看`,
  youAre: '你是…',
  movieType: (user) => `@${user} 的電影類型`,
  crown: '為你的年度電影\n戴上*皇冠*',
  crownHint: '點一部為它加冕。',
  crownPick: (film) => `為 ${film} 加冕`,
  verdict: '勝過',
  share: {
    design: '設計',
    color: '顏色',
    designs: { orbs: '球體', crown: '皇冠', picks: '精選', mosaic: '拼貼', lineup: '片單', calendar: '日曆', filmstrip: '膠卷', type: '類型' },
    colors: { night: '夜晚', orange: '橘色', green: '綠色', blue: '藍色', paper: '紙張' },
    swap: '換一部',
    again: '重新播放',
    people: '最愛',
    actors: '演員',
    directors: '導演',
    noCredits: '這份日記沒有演職員資料。',
    posterMissing: '這張圖片少了一張海報。請再試一次。',
  },
}

const TITLES: Record<WrapLocale, WrapTitles> = { en: EN, tr: TR, es: ES, pt: PT, id: ID, fr: FR, zh: ZH }

export function wrapTitles(locale: WrapLocale): WrapTitles {
  return TITLES[locale] ?? EN
}
