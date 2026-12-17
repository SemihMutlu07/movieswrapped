{
  const $ = (s) => document.querySelector(s),
    $$ = (s) => [...document.querySelectorAll(s)];
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const T = {
    en: {
      nav1: 'Dashboard',
      h1a: 'Your',
      h1b: 'year',
      h1c: 'in film.',
      sub: 'Everything you watched, logged and loved in 2026, turned into a story made only for you.',
      get: 'Get your Wrapped',
      note: 'Demo: every name plays the real 2026 of @semihmutsuz. Fan project, not affiliated with Letterboxd.',
      f1: 'Your stats',
      f1s: 'Films, hours and ratings',
      f2: 'Your taste',
      f2s: 'Decades, deep cuts, personality',
      f3: 'Your story',
      f3s: 'A card worth posting',
      ld: 'Building your Wrapped',
      st: [
        'Reading your diary',
        'Counting 166 films',
        'Comparing you with 158 members',
        'Cutting your story',
      ],
      c1: 'Movies',
      c2: 'Wrapped',
      begin: 'Tap to begin',
      n1: 'Your year',
      n2: 'in numbers',
      n3: 'films watched',
      r1: 'days with a film',
      r2: 'hours of cinema',
      r3: 'average rating',
      t1: 'You travel',
      t2: 'through time',
      dec: ['2020s', '2000s and 2010s', '1980s and 1990s', 'Before 1980'],
      tf: '34 of your films are older than 1980. Hitchcock got five of them.',
      o1: 'Only you',
      o2: 'films nobody else in our 158 diaries logged.',
      o3: 'Tap for the next one',
      w1: 'The one',
      w2: 'that won',
      w3: 'Tap the card',
      w4: 'The first film of your year, on January 1.',
      p1: 'Your movie',
      p2: 'personality',
      p3: 'Tap to unfold',
      pa: ['The', 'deep-cut', 'hunter'],
      pt: 'While everyone watched the same ten films, you went digging. A typical member has 8 films to themselves. You have 37.',
      e1: 'That was',
      e2: 'your year',
      e3: 'Make my card',
      shh: 'Share your Wrapped',
      shp: 'Pick a colour, save your card and post it.',
      d916: 'Download for stories (9:16)',
      d11: 'Download square (1:1)',
      tw: 'Share on X',
      cp: 'Copy link',
      again: 'Replay',
      home: 'Home',
      stats: 'Stats',
      dh: 'Your Wrapped',
      dp: 'Relive your years in film.',
      nw: 'New Wrapped',
      play: 'Play',
      no: 'Not imported yet',
      sh2: 'Your 2026',
      sp2: 'Films per month. August was the busiest.',
      k: ['films', 'hours', 'only you', 'average'],
      mo: 'JFMAMJJASOND',
      copied: 'Link copied.',
      saved: 'Saved.',
      nosave: 'Downloads are not available here. Take a screenshot of the card.',
      nocopy: 'Could not copy. The link is movieswrapped.com',
      card1: 'My year',
      card2: 'in film.',
      prev: 'Previous',
      next: 'Next',
      close: 'Close',
    },
    tr: {
      nav1: 'Panel',
      h1a: 'Filmlerle',
      h1b: 'geçen',
      h1c: 'yılın.',
      sub: '2026’da izlediğin, kaydettiğin ve sevdiğin her şey, yalnızca sana ait bir hikâyede.',
      get: 'Wrapped’ımı göster',
      note: 'Demo: her isim @semihmutsuz’un gerçek 2026’sını oynatır. Hayran projesidir, Letterboxd ile bağlantısı yoktur.',
      f1: 'Sayıların',
      f1s: 'Filmler, saatler, puanlar',
      f2: 'Zevkin',
      f2s: 'Dönemler, keşifler, kişilik',
      f3: 'Hikâyen',
      f3s: 'Paylaşmaya değer bir kart',
      ld: 'Wrapped’ın hazırlanıyor',
      st: ['Günlüğün okunuyor', '166 film sayılıyor', '158 üyeyle karşılaştırılıyor', 'Hikâyen kurgulanıyor'],
      c1: 'Movies',
      c2: 'Wrapped',
      begin: 'Başlamak için dokun',
      n1: 'Sayılarla',
      n2: 'senin yılın',
      n3: 'film izledin',
      r1: 'gün film izledin',
      r2: 'saat sinema',
      r3: 'ortalama puan',
      t1: 'Zamanda',
      t2: 'geziyorsun',
      dec: ['2020’ler', '2000’ler ve 2010’lar', '1980’ler ve 1990’lar', '1980 öncesi'],
      tf: '34 filmin 1980’den eski. Beşi Hitchcock’tan.',
      o1: 'Sadece sen',
      o2: 'film, 158 günlük içinde yalnızca seninkinde var.',
      o3: 'Sıradaki için dokun',
      w1: 'Yılın',
      w2: 'kazananı',
      w3: 'Karta dokun',
      w4: 'Yılının ilk filmi, 1 Ocak’ta izledin.',
      p1: 'Sinema',
      p2: 'kişiliğin',
      p3: 'Açmak için dokun',
      pa: ['Derin', 'arşiv', 'avcısı'],
      pt: 'Herkes aynı on filmi izlerken sen kazıya çıktın. Tipik bir üyenin yalnız kendine ait 8 filmi var. Senin 37.',
      e1: 'Yılın',
      e2: 'buydu',
      e3: 'Kartımı hazırla',
      shh: 'Wrapped’ını paylaş',
      shp: 'Bir renk seç, kartını kaydet, paylaş.',
      d916: 'Hikâye için indir (9:16)',
      d11: 'Kare indir (1:1)',
      tw: 'X’te paylaş',
      cp: 'Bağlantıyı kopyala',
      again: 'Tekrar izle',
      home: 'Ana sayfa',
      stats: 'İstatistik',
      dh: 'Wrapped’ların',
      dp: 'Film yıllarını yeniden yaşa.',
      nw: 'Yeni Wrapped',
      play: 'Oynat',
      no: 'Henüz aktarılmadı',
      sh2: 'Senin 2026’n',
      sp2: 'Aylara göre filmler. En yoğunu ağustos.',
      k: ['film', 'saat', 'sadece sen', 'ortalama'],
      mo: 'OŞMNMHTAEEKA',
      copied: 'Bağlantı kopyalandı.',
      saved: 'Kaydedildi.',
      nosave: 'Burada indirme çalışmıyor. Kartın ekran görüntüsünü al.',
      nocopy: 'Kopyalanamadı. Bağlantı: movieswrapped.com',
      card1: 'Filmlerle',
      card2: 'yılım.',
      prev: 'Önceki',
      next: 'Sonraki',
      close: 'Kapat',
    },
  };
  const X = {
    en: {
      g1: 'How many films',
      g2: 'did you watch?',
      gs: 'Drag to guess',
      gb: 'Show the real number',
      low: (n) => `You guessed ${n} too low.`,
      hi: (n) => `You guessed ${n} too high.`,
      eq: 'Exactly right. Show-off.',
      you: 'You',
      typ: 'Typical member',
      rk: '11th of 158 members',
      m1: 'Your year,',
      m2: 'month by month',
      ms: 'Slide across the months',
      mn: [
        'January',
        'February',
        'March',
        'April',
        'May',
        'June',
        'July',
        'August',
        'September',
        'October',
        'November',
        'December',
      ],
      fl: (n) => (n === 1 ? '1 film' : n + ' films'),
      bs: 'Best rated: ',
      m7: 'Your busiest month. Eleven of these came in eight days.',
      m4: 'Your quietest stretch: 16 days without a film.',
      w1: 'Saturday',
      w2: 'is movie night',
      wd: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      wf: ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'],
      wt: (n, d) => `${n} films on ${d}`,
      f1: ['8 nights in a row', 'from February 11'],
      f2: ['7 films in one day', 'March 14, six of them shorts'],
      f3: ['16 days off', 'your longest break, in May'],
      ds: 'Tap a decade',
      df: [
        'Die My Love, The Drama',
        'Gone Girl, Still Walking',
        'A Bug’s Life, Another Woman',
        'Rear Window, Don’t Look Now',
      ],
      dn: (n, f) => `${n} films. Five stars: ${f}.`,
      old: 'Your oldest was Rebecca, from 1940.',
      q1: 'You against',
      q2: 'everyone',
      qa: (n) => `Other members give it ${n} on average. Did you go higher or lower?`,
      ot: 'Others',
      up: 'Higher',
      dw: 'Lower',
      yes: 'Right.',
      no: 'Nope.',
      gv: (n, u) => `You rated it ${n} stars ${u ? 'higher' : 'lower'}.`,
      qe: (n) =>
        `${n} of 3. Across the 45 films we could compare, you rate almost exactly like everyone. Just never on the same films.`,
      o5: 'A typical member has 8.',
      o6: 'Swipe the cards',
      a1: 'Who did you',
      a2: 'watch most?',
      as: 'Take a guess',
      ay: 'You know yourself.',
      an: 'It was Robert Downey Jr.',
      at: 'Seven films, six of them between August 3 and 10. Behind the camera it was a tie: Hitchcock and Louis Malle, five each.',
      v1: 'Crown your',
      v2: 'film of the year',
      vs: '27 films got five stars. These are your finalists.',
      vh: 'Tap one to crown it',
      vt: [
        'You watched it on January 1 and nothing beat it.',
        'February 6, in the middle of three Hitchcock nights in a row.',
        'A rewatch, and it still got five stars.',
      ],
      e: [
        ['37', 'films nobody else logged. Typical is 8.'],
        ['34', 'films older than 1980'],
        ['15', 'films you came back to'],
      ],
      cl1: 'You’re in the',
      cl2: '100+ movie club',
      cm: 'Member 13 of 31',
      cf: 'Film number 100',
      cd: 'Gone Girl, July 10',
      ch: 'Tap the card to turn it over',
      cp: '31 of 158 members logged 100 films this year. You were the 13th to get there.',
      cb: 'Your road to 166',
      mi: [
        [1, 'CMXXIV', 'January 1'],
        [50, 'Boğaziçi Bizimdir', 'March 17'],
        [100, 'Gone Girl', 'July 10'],
        [150, 'Primetime', 'October 27'],
      ],
      cn: '34 more films and you join the eight members past 200.',
      h1: '262 hours',
      h2: 'in the dark',
      hm: 'minutes',
      hs: 'Slide from shortest to longest',
      hf: [
        ['Almost 11 days', 'without a break'],
        ['105 minutes', 'your typical film'],
        ['26 films', '40 minutes or less'],
      ],
      ht: [
        'The shortest. 4.5 stars for two minutes.',
        'Short, and still 4.5 stars.',
        'One of your three finalists, 5 stars.',
        'Your 700th film ever, by your own count. 4 stars.',
        'Nearly four hours. You gave it 2 stars.',
        'The longest, and it got 5 stars.',
      ],
      r1: 'You had things',
      r2: 'to say',
      rs: '163 reviews, 7,973 words',
      rvk: ['Most discussed', 'Longest', 'Shortest', 'Favourite word'],
      rv: [
        ['The Odyssey', '6 comments. It means “the divinity was a bit too good”.'],
        ['Opening Night', '292 words. This is one of them.'],
        ['Amores Perros', 'One word. It means “dogs”.'],
        ['“baya” means “pretty” or “quite”', 'You wrote it 26 times this year'],
      ],
      card: 'Card colour',
      themes: ['Sunset', 'Neon', 'Ocean'],
      fx: [
        ['Busiest day', 'March 14, with 7 films'],
        ['Longest streak', '8 nights, from February 11'],
        ['Longest break', '16 days in May'],
        ['Most seen', 'Robert Downey Jr., 7 films'],
        ['Directors', 'Hitchcock and Louis Malle, 5 each'],
        ['Biggest disagreement', 'Die My Love: you 5, others 3.3'],
        ['100+ movie club', '13th of 31 members to get in'],
        ['Longest film', 'La Commune (Paris, 1871), 345 minutes'],
        ['Reviews', '163 reviews, 7,973 words'],
      ],
    },
    tr: {
      g1: 'Kaç film',
      g2: 'izledin?',
      gs: 'Sürükle ve tahmin et',
      gb: 'Gerçek sayıyı göster',
      low: (n) => `${n} film eksik tahmin ettin.`,
      hi: (n) => `${n} film fazla tahmin ettin.`,
      eq: 'Tam isabet. Havalısın.',
      you: 'Sen',
      typ: 'Tipik üye',
      rk: '158 üye içinde 11. sıradasın',
      m1: 'Yılın,',
      m2: 'ay ay',
      ms: 'Ayların üstünde kaydır',
      mn: [
        'Ocak',
        'Şubat',
        'Mart',
        'Nisan',
        'Mayıs',
        'Haziran',
        'Temmuz',
        'Ağustos',
        'Eylül',
        'Ekim',
        'Kasım',
        'Aralık',
      ],
      fl: (n) => n + ' film',
      bs: 'En yüksek puan: ',
      m7: 'En yoğun ayın. Bunların 11’i sekiz günde izlendi.',
      m4: 'En sessiz dönemin: filmsiz 16 gün.',
      w1: 'Cumartesi',
      w2: 'film gecesi',
      wd: ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'],
      wf: [
        'Pazartesileri',
        'Salıları',
        'Çarşambaları',
        'Perşembeleri',
        'Cumaları',
        'Cumartesileri',
        'Pazarları',
      ],
      wt: (n, d) => `${d} ${n} film`,
      f1: ['Üst üste 8 gece', '11 Şubat’tan itibaren'],
      f2: ['Bir günde 7 film', '14 Mart, altısı kısa film'],
      f3: ['16 gün ara', 'en uzun molan, mayısta'],
      ds: 'Bir döneme dokun',
      df: [
        'Die My Love, The Drama',
        'Gone Girl, Still Walking',
        'A Bug’s Life, Another Woman',
        'Rear Window, Don’t Look Now',
      ],
      dn: (n, f) => `${n} film. Beş yıldız: ${f}.`,
      old: 'En eskisi 1940 yapımı Rebecca.',
      q1: 'Herkese karşı',
      q2: 'sen',
      qa: (n) => `Diğer üyelerin ortalaması ${n}. Sen daha mı yüksek verdin, daha mı düşük?`,
      ot: 'Diğerleri',
      up: 'Yüksek',
      dw: 'Düşük',
      yes: 'Doğru.',
      no: 'Yanlış.',
      gv: (n, u) => `Herkesten ${n} yıldız ${u ? 'yüksek' : 'düşük'} verdin.`,
      qe: (n) =>
        `3 soruda ${n} doğru. Karşılaştırdığımız 45 filmde ortalaman herkesle neredeyse aynı. Sadece aynı filmlerde değil.`,
      o5: 'Tipik bir üyede 8 tane.',
      o6: 'Kartları kaydır',
      a1: 'En çok kimi',
      a2: 'izledin?',
      as: 'Tahmin et',
      ay: 'Kendini tanıyorsun.',
      an: 'Cevap: Robert Downey Jr.',
      at: 'Yedi film, altısı 3–10 Ağustos arasında. Kamera arkasında beraberlik var: Hitchcock ve Louis Malle, beşer film.',
      v1: 'Yılın filmini',
      v2: 'sen seç',
      vs: '27 filme beş yıldız verdin. Finalistler bunlar.',
      vh: 'Birine dokun, kazansın',
      vt: [
        '1 Ocak’ta izledin, yıl boyu onu geçen olmadı.',
        '6 Şubat, üç gecelik Hitchcock serisinin tam ortası.',
        'Tekrar izledin, yine beş yıldız aldı.',
      ],
      e: [
        ['37', 'filmi başka kimse kaydetmedi. Tipik sayı 8.'],
        ['34', 'film 1980’den eski'],
        ['15', 'filme geri döndün'],
      ],
      cl1: '100+ film',
      cl2: 'kulübündesin',
      cm: '31 üyeden 13.sü',
      cf: '100. filmin',
      cd: 'Gone Girl, 10 Temmuz',
      ch: 'Çevirmek için karta dokun',
      cp: '158 üyeden 31’i bu yıl 100 film kaydetti. Oraya 13. sırada ulaştın.',
      cb: '166’ya giden yol',
      mi: [
        [1, 'CMXXIV', '1 Ocak'],
        [50, 'Boğaziçi Bizimdir', '17 Mart'],
        [100, 'Gone Girl', '10 Temmuz'],
        [150, 'Primetime', '27 Ekim'],
      ],
      cn: '34 film daha izlersen 200’ü geçen sekiz üyeye katılırsın.',
      h1: '262 saat',
      h2: 'karanlıkta',
      hm: 'dakika',
      hs: 'En kısadan en uzuna kaydır',
      hf: [
        ['Neredeyse 11 gün', 'hiç ara vermeden'],
        ['105 dakika', 'tipik filminin süresi'],
        ['26 film', '40 dakika ya da daha kısa'],
      ],
      ht: [
        'En kısası. İki dakikaya 4,5 yıldız.',
        'Kısa ama yine 4,5 yıldız.',
        'Üç finalistinden biri, 5 yıldız.',
        'Kendi sayımına göre 700. filmin. 4 yıldız.',
        'Neredeyse dört saat. 2 yıldız verdin.',
        'En uzunu, üstelik 5 yıldız aldı.',
      ],
      r1: 'Söyleyecek',
      r2: 'çok şeyin vardı',
      rs: '163 inceleme, 7.973 kelime',
      rvk: ['En çok konuşulan', 'En uzun', 'En kısa', 'Favori kelimen'],
      rv: [
        ['The Odyssey', '6 yorum. Popüler incelemelerinde en çok konuşulan.'],
        ['Opening Night', '292 kelime. Bu da içinden biri.'],
        ['Amores Perros', 'Tek kelimelik inceleme.'],
        ['Favori kelimen', 'Bu yıl 26 kez yazdın'],
      ],
      card: 'Kart rengi',
      themes: ['Gün batımı', 'Neon', 'Okyanus'],
      fx: [
        ['En yoğun gün', '14 Mart, 7 film'],
        ['En uzun seri', '8 gece, 11 Şubat’tan itibaren'],
        ['En uzun ara', 'Mayısta 16 gün'],
        ['En çok izlediğin', 'Robert Downey Jr., 7 film'],
        ['Yönetmenler', 'Hitchcock ve Louis Malle, beşer'],
        ['En büyük ayrılık', 'Die My Love: sen 5, diğerleri 3,3'],
        ['100+ film kulübü', '31 üye içinde 13. giren'],
        ['En uzun film', 'La Commune (Paris, 1871), 345 dakika'],
        ['İncelemeler', '163 inceleme, 7.973 kelime'],
      ],
    },
  };
  const RUN = [
    ['Passing', 2],
    ['Just Like Before', 34],
    ['Rear Window', 112],
    ['The Odyssey', 173],
    ['Love Exposure', 237],
    ['La Commune (Paris, 1871)', 345],
  ];
  const QT = [
    ['“TANRISALLIK biraz fazla iyiydi”', 2.4],
    ['“Could be simpler and direct.”', 2.9],
    ['“Köpekler”', 3.05],
    ['“baya”', 4.9],
  ];
  const x = (k) => X[L][k],
    num = (n) => {
      const v = n.toFixed(1);
      return L === 'tr' ? v.replace('.', ',') : v;
    };
  const BEST = [
    'The Worst Person in the World, Don’t Look Now',
    'Ticket, The Supplement',
    'thirtyfour, A Soccer Game Journal',
    'Yellow Letters, The Drama',
    'Pixote, Another Round',
    'May Fools',
    'The Garage, Moonrise Kingdom',
    'The Virgin Suicides, Spider-Man: Brand New Day',
    'A Bug’s Life',
    'Still Walking, Primetime',
    'All of your Stars are but Dust on My Shoes',
    'Wild Horse Nine',
  ];
  const WK = [23, 27, 18, 23, 22, 34, 19],
    WP = [
      [0, 0.4, 6.5, 'o2'],
      [6.2, -0.4, 7.1, 'o1'],
      [13.2, 0, 5.7, 'o3'],
      [15, 5.3, 6.5, 'o2'],
      [0, 7.2, 6.4, 'o3'],
      [6.7, 6.5, 8, 'o1'],
      [14.6, 11.7, 5.9, 'o2'],
    ];
  const QZ = [
    ['Die My Love', 3.3, 5, 'sun'],
    ['A Clockwork Orange', 4.6, 3, 'lake'],
    ['The Drama', 3.6, 5, 'hill'],
  ];
  const WHO = [
    ['Frances McDormand', 4],
    ['Robert Downey Jr.', 7],
    ['Robert Pattinson', 4],
    ['Matthew McConaughey', 4],
  ];
  const FIN = [
    ['The Worst Person in the World', 'p-worst.jpg'],
    ['Rear Window', 'p-rear.jpg'],
    ['Another Woman', 'p-another.jpg'],
  ];
  const THEME = [
    ['#ffb04a,#ff6a1c,#e0338f,#6a2cf0,#1a0b45', '#ff5fd0,#c026d3,#6d28ff,#160a3a'],
    ['#ff9be8,#e02bd0,#8a2bff,#3a12b8,#12062e', '#dcfb4d,#7be05a,#1f8f8a,#0a1f3a'],
    ['#b9f3ff,#3fb6ff,#2a5bff,#3a1fb0,#0a0b30', '#ffd0f0,#ff6fb5,#8a3bff,#160a3a'],
  ];
  const fresh = () => ({
    g: 100,
    gd: 0,
    m: 7,
    w: 5,
    d: -1,
    q: 0,
    qa: null,
    qs: 0,
    who: -1,
    win: -1,
    p: 0,
    f: 0,
    h: 5,
    r: 0,
  });
  let A = fresh(),
    theme = 0;
  const MO = [17, 23, 16, 13, 7, 16, 15, 25, 8, 15, 10, 1],
    ONLY = [
      ['Lenny', 1974, 'sun'],
      ['Culloden', 1964, 'moon'],
      ['Love Streams', 1984, 'lake'],
      ['May Fools', 1990, 'field'],
      ['The War Game', 1966, 'cinema'],
      ['Zazie dans le Métro', 1960, 'hill'],
    ],
    URL_ = 'https://movieswrapped.com';
  let L = 'en',
    view = 'land',
    i = 0,
    name = 'semihmutsuz',
    tab = 'w',
    od = 0,
    tmr = [],
    cnt = 0;
  const t = (k) => T[L][k];
  /* grain */
  {
    const c = document.createElement('canvas');
    c.width = c.height = 180;
    const x = c.getContext('2d'),
      d = x.createImageData(180, 180);
    for (let k = 0; k < d.data.length; k += 4) {
      d.data[k] = d.data[k + 1] = d.data[k + 2] = Math.random() * 255;
      d.data[k + 3] = 255;
    }
    x.putImageData(d, 0, 0);
    document.documentElement.style.setProperty('--n', `url(${c.toDataURL()})`);
  }
  $('#reel').innerHTML = [...Array(2)]
    .map(() =>
      ['hill', 'lake', 'hero', 'moon', 'sun', 'field'].map((n) => `<img src="${n}.jpg" alt="">`).join(''),
    )
    .join('');
  const film = (st, p = 'pa') =>
    `<svg class="sfilm" style="${st}" viewBox="0 0 900 900" aria-hidden="true"><use href="#film"/></svg>`;
  const star =
    '<svg viewBox="0 0 24 24" fill="#dcfb4d" aria-hidden="true"><path d="M12 1.600l3.100 6.700 7.300.9-5.400 5 1.400 7.200L12 17.800l-6.400 3.600L7 14.200l-5.400-5 7.300-.9z"/></svg>';
  const ic = (p) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const head = (a, b, lime) =>
    `<h2 class="big tl in">${t(a)}<br><span class="${lime ? 'lime' : ''}">${t(b)}</span></h2>`;
  const range = (min, max, v, l) =>
    `<input class="cov" type="range" min="${min}" max="${max}" value="${v}" aria-label="${l}">`;
  const fact = (p, a) =>
    `<div class="row"><span style="display:contents">${ic(p)}</span><span><b>${a[0]}</b>, ${a[1]}</span></div>`;
  const hd = (a, b) => `<h2 class="big tl in">${a}<br>${b}</h2>`;
  const S = [
    () =>
      `<div style="margin:auto 0"><h2 class="big tl slam" lang="en" style="font-size:4.300em">${t('c1')}<br>${t('c2')}<br><span class="lime" style="font-size:1.450em">2026</span></h2><p class="in" style="--i:5;font-size:1.350em;font-weight:800;margin-top:.9em">@${esc(name)}</p></div><p class="hint in" style="--i:7">${t('begin')}</p>`,
    () =>
      A.gd
        ? `${film('left:-1em;top:41em')}${hd(t('n1'), t('n2'))}<p class="big lime slam" style="--i:1;font-size:9.600em;line-height:.8;letter-spacing:-.07em;transform:rotate(-7deg);margin:.2em 0 0 -.04em" id="num">0</p><p class="big tl in" style="--i:3;font-size:2.100em;margin:.3em 0 0">${t('n3')}</p><p class="in" style="--i:5;font-weight:800;font-size:1.200em;margin-top:.9em">${A.g === 166 ? x('eq') : A.g < 166 ? x('low')(166 - A.g) : x('hi')(A.g - 166)}</p><div class="cmp in" style="--i:6"><span>${x('you')}</span><i style="width:100%;background:linear-gradient(90deg,#b6e02e,#dcfb4d)"></i><span>166</span><span>${x('typ')}</span><i style="width:29%;background:#fff"></i><span>48</span></div>
<div class="in" style="--i:8">${[
            ['<path d="M4 20V10M10 20V4M16 20v-8M22 20V7"/>', x('rk')],
            [
              '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 2v5M16 2v5"/>',
              '129 ' + t('r1'),
            ],
            ['<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>', '262 ' + t('r2')],
          ]
            .map(([p, w]) => `<div class="row" style="font-weight:700">${ic(p)}<span>${w}</span></div>`)
            .join('')}</div>`
        : `${hd(x('g1'), x('g2'))}<p class="big lime" id="gn" style="font-size:12em;line-height:.8;letter-spacing:-.07em;margin:auto 0 0 -.03em;transform:rotate(-6deg)">${A.g}</p><div style="margin:auto 0 0"><p style="font-weight:800;font-size:1.250em">${x('gs')}</p><div class="rng tapme"><i></i><b><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6"/></svg></b>${range(1, 300, A.g, x('gs'))}</div></div><button type="button" class="cta tapme" id="gb" style="margin-top:.4em">${x('gb')}</button>`,
    () =>
      `${hd(x('cl1'), x('cl2'))}<button type="button" class="club tapme in" id="club" style="--i:2" aria-label="${x('ch')}"><span><span class="fa"><b style="font-size:1.150em">@${esc(name)}</b><span class="hg" style="margin:auto 0 0 -.05em">100+</span><span class="big" lang="en" style="font-size:2.100em;margin:.35em 0 auto">movie club</span><span style="font-weight:800;font-size:1.150em">${x('cm')}</span><span style="font-weight:600;font-size:1.080em;margin-top:.25em">${x('cf')}: ${x('cd')}</span></span><span class="fa bk"><b style="font-size:1.450em;letter-spacing:-.02em">${x('cb')}</b>${x(
        'mi',
      )
        .map(([n, f, d]) => `<span class="ms"><b>${n}</b><span><span>${f}</span>${d}</span></span>`)
        .join(
          '',
        )}<span style="font-weight:700;line-height:1.300;margin-top:auto">${x('cn')}</span></span></span></button><p class="in" style="--i:5;font-weight:700;font-size:1.150em;line-height:1.350;margin-top:1.500em">${x('cp')}</p><p class="hint">${x('ch')}</p>`,
    () =>
      `${hd(x('m1'), x('m2'))}<div class="mb tapme">${MO.map((n, k) => `<i style="--i:${k};height:${Math.max(7, n * 4)}%"></i>`).join('')}${range(0, 11, A.m, x('ms'))}</div><div class="pn" id="pn" aria-live="polite"></div><p class="hint">${x('ms')}</p>`,
    () =>
      `${hd(x('w1'), x('w2'))}<div class="wk tapme" id="wk">${WP.map(([l, tp, w, c], k) => `<button type="button" class="${c} in" style="--i:${k + 1};left:${l}em;top:${tp}em;width:${w}em;height:${w}em" data-w="${k}"><span>${x('wd')[k]}</span>${WK[k]}</button>`).join('')}</div><p class="big" id="wt2" style="font-size:1.900em;line-height:1.050;margin:.8em 0 .5em" aria-live="polite"></p><div class="in" style="--i:9;margin-top:auto">${fact('<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z"/>', x('f1'))}${fact('<path d="M13 2L4 14h7l-1 8 10-13h-7z"/>', x('f2'))}${fact('<path d="M20 14A8.500 8.500 0 1 1 10 4a7 7 0 0 0 10 10z"/>', x('f3'))}</div>`,
    () =>
      `${hd(x('h1'), x('h2'))}<div class="ring in" style="--i:2"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="94" stroke="rgba(255,255,255,.2)"/><circle class="ar" cx="100" cy="100" r="94" pathLength="360" stroke-dasharray="360 360" stroke-dashoffset="360"/></svg><div><b id="rm"></b><span style="font-weight:800;font-size:1.200em">${x('hm')}</span></div></div><p class="tn" id="tn" aria-live="polite"></p><div class="rng tapme" style="margin:.3em 0 .2em"><i></i><b><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6"/></svg></b>${range(0, 5, A.h, x('hs'))}</div><p style="font-weight:700;text-align:center">${x('hs')}</p><div class="in" style="--i:5;margin-top:auto">${x(
        'hf',
      )
        .map((a, k) =>
          fact(
            [
              '<path d="M20 14A8.500 8.500 0 1 1 10 4a7 7 0 0 0 10 10z"/>',
              '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
              '<path d="M13 2L4 14h7l-1 8 10-13h-7z"/>',
            ][k],
            a,
          ),
        )
        .join('')}</div>`,
    () =>
      `<div style="position:absolute;z-index:-1;left:-12%;right:-12%;bottom:-6%;height:36%;background:url(hill.jpg) 50% 66%/cover;border-radius:60% 100% 0 0/52% 60% 0 0" class="in"></div>${head('t1', 't2')}<p class="in" style="--i:1;font-weight:700;font-size:1.150em;margin-top:.8em">${x('ds')}</p><div id="dc">${[
        [53, 32, '#ff4fc3,#ffb6ec'],
        [50, 30, '#8b45ff,#c9a2ff'],
        [29, 17, '#3f8cff,#a9d8ff'],
        [34, 20, '#ff6a1c,#ffc07a'],
      ]
        .map(
          ([n, p, c], k) =>
            `<button type="button" class="dc tapme in" style="--i:${k + 2}" aria-expanded="${A.d === k}" data-d="${k}"><span class="bl"><span>${t('dec')[k]}</span><span>${L === 'tr' ? '%' + p : p + '%'}</span></span><span class="tr" style="display:block"><i style="--i:${k + 2};width:${p * 2.6}%;background:linear-gradient(90deg,${c})"></i></span><span class="more"><span>${x('dn')(n, x('df')[k])}</span></span></button>`,
        )
        .join(
          '',
        )}</div><p class="in" style="--i:9;margin-top:auto;font-weight:800;font-size:1.350em;line-height:1.250;text-shadow:0 0 1em #0a080d,0 0 .4em #0a080d">${x('old')}</p>`,
    () => `${hd(x('q1'), x('q2'))}<div id="qz"></div>`,
    () =>
      `<h2 class="big tl in">${t('o1')}</h2><div style="display:flex;align-items:flex-end;gap:.8em;margin-top:.3em"><p class="big lime slam" style="--i:2;font-size:8.600em;line-height:.82;letter-spacing:-.07em;padding-right:.14em;flex:none;transform:rotate(-6deg)">37</p><p class="in" style="--i:4;font-weight:800;font-size:1.200em;line-height:1.200;padding-bottom:.2em">${t('o2')}<br><span class="lime">${x('o5')}</span></p></div><div class="deck tapme in" style="--i:6" id="deck"></div><p class="hint">${x('o6')}</p>`,
    () => `${hd(x('a1'), x('a2'))}<div class="opt tapme" id="opt"></div><p class="res" id="or"></p>`,
    () =>
      `${hd(x('r1'), x('r2'))}<p class="in" style="--i:1;font-weight:800;font-size:1.250em;margin-top:.8em">${x('rs')}</p><div class="pl4 tapme in" style="--i:3" id="rk">${x(
        'rvk',
      )
        .map((k, j) => `<button type="button" data-r="${j}">${k}</button>`)
        .join('')}</div><div id="rq" aria-live="polite"></div>`,
    () =>
      `${hd(x('v1'), x('v2'))}<p class="in" style="--i:1;font-weight:700;font-size:1.150em;line-height:1.300;margin-top:.8em">${x('vs')}</p><div class="fan tapme in" style="--i:3" id="fan">${FIN.map((f, k) => `<button type="button" style="--x:${[-5.4, 0, 5.4][k]}em;--y:${[1.5, 0, 1.5][k]}em;--a:${[-11, 1, 12][k]}deg;z-index:${k === 1 ? 2 : 1}" aria-label="${f[0]}" data-f="${k}"><img src="${f[1]}" alt=""></button>`).join('')}</div><div id="vr" style="min-height:8em;margin-top:auto" aria-live="polite"></div>`,
    () =>
      `${head('p1', 'p2')}<button type="button" class="paper ball tapme" id="paper" aria-label="${t('p3')}" style="text-align:left"><span class="big" style="display:block">${t('pa').join('<br>')}</span><p>${t('pt')}</p></button><div class="ev" id="ev"></div><p class="hint" id="ph3">${t('p3')}</p>`,
    () =>
      `${film('left:8em;top:-19em')}<div style="margin:auto 0 1.400em"><h2 class="big tl slam" style="font-size:4.900em">${t('e1')}<br><span class="lime">${t('e2')}</span></h2></div><button type="button" class="cta tapme in" style="--i:5;margin-top:0" data-go="share">${t('e3')}</button>`,
  ];
  const ID = [
    'cover',
    'count',
    'club',
    'month',
    'week',
    'time',
    'dec',
    'quiz',
    'only',
    'who',
    'rev',
    'crown',
    'paper',
    'end',
  ];
  // where the four spheres sit on each screen: [size, left, top] in em. They glide between these.
  const OFF = { l: [14, -18, 20], r: [14, 34, 20], b: [14, 8, 56], t: [14, 6, -18] };
  const PLACE = {
    cover: () => [[27, 1, 28], [19, 12, -4], OFF.r, [20, -9, 7]],
    count: () =>
      A.gd
        ? [OFF.b, [24, 9, 10], [20, -8, 38], OFF.r]
        : [[28, 6 - A.g / 60, 18], [17, -8, 34], OFF.t, [7, 19, 4 + A.g / 40]],
    club: () =>
      A.f
        ? [
            [18, 14, 36],
            [30, -13, 16],
            [15, 15, -5],
            [10, -5, 42],
          ]
        : [[30, -13, 18], [18, 14, -6], [20, 13, 36], OFF.l],
    month: () => [[28, -16 + A.m * 2.1, 38], [18, 12, -5], OFF.l, [8, -4 + A.m * 0.5, 48]],
    week: () => [OFF.b, OFF.l, [16, 14, -6], OFF.r],
    time: () => {
      const w = 6.8 + A.h * 1.5,
        g = $('.ring'),
        f = parseFloat(getComputedStyle($('#orbs')).fontSize),
        cx = (g.offsetLeft + g.offsetWidth / 2) / f,
        cy = (g.offsetTop + g.offsetHeight / 2) / f;
      return [[w, cx - w / 2, cy - w / 2], [17, 15, -6], OFF.l, [20, -12, 40]];
    },
    dec: () => [OFF.l, [17, 14, -5], OFF.b, [9, -5, 17 + (A.d < 0 ? 0 : A.d * 4)]],
    quiz: () => {
      const d = A.qa === null ? 0 : 3;
      return [
        [OFF.l, [18, 13, -6], [26, -10, 26 - d], OFF.r],
        [[18, 14, -5], [30, 7, 29 - d], OFF.b, OFF.l],
        [OFF.t, [16, -10, 38], [17, 14, -5], [28, 4, 25 - d]],
      ][A.q];
    },
    only: () => [[30, -8 + (od % 3) * 3, 22], [16, 15, -3], OFF.r, OFF.l],
    who: () =>
      A.who < 0
        ? [OFF.l, [28, 4, 26], [17, -9, -4], OFF.r]
        : [OFF.l, [32, -9, 28], [15, 15, -4], [8, 18, 44]],
    rev: () =>
      [
        [[18, 13, -6], OFF.l, [26, -9, 24], [12, 16, 40]],
        [[18, 12, -5], OFF.t, [26, 6, 27], [14, -7, 38]],
        [[16, 14, -4], OFF.t, [28, -3, 32], [10, -5, 14]],
        [[20, 11, -7], OFF.t, [30, -10, 18], [16, 14, 34]],
      ][A.r],
    crown: () =>
      A.win < 0
        ? [[20, 12, 36], OFF.t, [30, -9, 14], OFF.l]
        : [[20, [12, -8, 13][A.win], 37], [13, [-6, 17, -6][A.win], -4], [32, -4, 11], OFF.l],
    paper: () =>
      A.p ? [[14, 15, -5], [30, -6, 25], [15, 15, 42], OFF.l] : [OFF.t, [26, -1, 14], [12, 18, 44], OFF.l],
    end: () => [
      [34, -5, 16],
      [18, -9, -4],
      [9, 17, 47],
      [7, 19, 10],
    ],
  };
  let dragT = 0;
  function place(quick) {
    if (view !== 'story') return;
    const o = $('#orbs');
    if (quick) {
      o.classList.add('drag');
      clearTimeout(dragT);
      dragT = setTimeout(() => o.classList.remove('drag'), 400);
    } else o.classList.remove('drag');
    PLACE[ID[i]]().forEach(
      ([w, l, t], k) => (o.children[k].style.transform = `translate(${l}em,${t}em) scale(${w / 34})`),
    );
    $('#story .back').style.transform = `rotate(${i * 26}deg) scale(1.150)`;
  }
  $('#story').addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const o = $('#orbs').style;
    o.setProperty('--px', (e.clientX / innerWidth - 0.5).toFixed(3));
    o.setProperty('--py', (e.clientY / innerHeight - 0.5).toFixed(3));
  });
  function turn() {
    const c = $('#club');
    c.style.setProperty('--f', A.f ? '180deg' : '0deg');
    c.setAttribute('aria-pressed', !!A.f);
    c.querySelector('.fa').setAttribute('aria-hidden', !!A.f);
    c.querySelector('.bk').setAttribute('aria-hidden', !A.f);
  }
  function hours() {
    const [f, m] = RUN[A.h],
      p = A.h * 20;
    $('#rm').textContent = m;
    $('.ar').style.strokeDashoffset = 360 - m;
    $('#tn').innerHTML = `${f}<small>${x('ht')[A.h]}</small>`;
    $('.rng i').style.width = p + '%';
    $('.rng b').style.left = `calc(1.700em + (100% - 3.400em)*${p / 100})`;
    save(1);
  }
  function says() {
    const [q, z] = QT[A.r],
      [f, n] = x('rv')[A.r];
    $$('#rk button').forEach((b, k) => b.setAttribute('aria-pressed', k === A.r));
    $('#rq').innerHTML =
      `<div class="slam" style="--i:0"><div class="qt"><q lang="${A.r === 1 ? 'en' : 'tr'}" style="font-size:${z}em">${q}</q><p class="ft">${f}<br><span style="font-weight:600">${n}</span></p></div></div>`;
    save();
  }
  const clearT = () => cancelAnimationFrame(cnt);
  function deck() {
    const d = $('#deck');
    if (!d) return;
    d.innerHTML = ONLY.map((o, k) => {
      const p = (k - od + ONLY.length) % ONLY.length;
      return `<button type="button" ${p ? 'tabindex="-1" aria-hidden="true"' : ''} style="background-image:linear-gradient(0deg,rgba(0,0,0,.65),transparent 60%),url(${o[2]}.jpg);z-index:${9 - p};opacity:${p > 3 ? 0 : 1};transform:translate(${[0, 1.1, -1.2, 0.4, 0, 0][p]}em,${[0, -0.5, 0.2, -0.9, 0, 0][p]}em) rotate(${[-4, 7, -12, 15, 0, 0][p]}deg) scale(${1 - p * 0.04})"><span>${esc(o[0])}<small>${o[1]}</small></span></button>`;
    }).join('');
  }
  function month() {
    $$('.mb i').forEach((e, k) => e.classList.toggle('on', k === A.m));
    $('#pn').innerHTML =
      `<h3 class="big" style="margin:0">${x('mn')[A.m]}<br><span class="lime">${x('fl')(MO[A.m])}</span></h3><p>${A.m === 7 ? x('m7') + '<br>' : A.m === 4 ? x('m4') + '<br>' : ''}${x('bs')}${BEST[A.m]}.</p>`;
  }
  function week() {
    $$('#wk button').forEach((e, k) => {
      e.classList.toggle('on', k === A.w);
      e.setAttribute('aria-pressed', k === A.w);
    });
    $('#wt2').textContent = x('wt')(WK[A.w], x('wf')[A.w]);
  }
  function quiz() {
    const q = QZ[A.q],
      end = A.q === 2 && A.qa !== null;
    $('#qz').innerHTML =
      `<div class="qz in" style="background-image:url(${q[3]}.jpg)"><div><b>${q[0]}</b>${A.qa === null ? `<p>${x('qa')(num(q[1]))}</p>` : ''}</div></div>${A.qa === null ? `<div class="ab tapme"><button type="button" data-a="1">${x('up')}</button><button type="button" data-a="0">${x('dw')}</button></div><p class="hint" style="margin-top:1.400em">${A.q + 1} / 3</p>` : `<div class="sc" aria-hidden="true"><u style="left:${Math.min(q[1], q[2]) * 20}%;width:${Math.abs(q[2] - q[1]) * 20}%"></u><i style="left:${q[1] * 20}%"><b>${num(q[1])}</b><span>${x('ot')}</span></i><i class="me" style="left:${q[2] * 20}%"><b>${num(q[2])}</b><span>${x('you')}</span></i></div><p class="res in" aria-live="polite"><span class="lime">${A.qa ? x('yes') : x('no')}</span> ${x('gv')(num(Math.abs(q[2] - q[1])), q[2] > q[1])}${end ? '<br>' + x('qe')(A.qs) : ''}</p>`}`;
    $$('#qz [data-a]').forEach((b) => (b.onclick = () => answer(+b.dataset.a)));
  }
  function answer(v) {
    const q = QZ[A.q];
    A.qa = q[2] > q[1] === !!v;
    if (A.qa) A.qs++;
    quiz();
    save();
  }
  function who() {
    const o = $('#opt'),
      d = A.who >= 0;
    o.innerHTML = WHO.map(
      ([n, c], k) =>
        `<button type="button" ${d ? 'disabled' : ''} class="${d && c === 7 ? 'ok' : ''}" data-o="${k}">${d ? `<i style="width:${(c / 7) * 100}%"></i>` : ''}<span>${n}</span>${d ? `<span>${c}</span>` : ''}</button>`,
    ).join('');
    $('#or').innerHTML = d
      ? `<span class="in" style="display:block"><span class="lime">${A.who === 1 ? x('ay') : x('an')}</span> <span style="font-weight:600;font-size:.9em">${x('at')}</span></span>`
      : `<span style="display:block;text-align:center;font-size:.85em">${x('as')}</span>`;
    o.onclick = (e) => {
      const b = e.target.closest('[data-o]');
      if (b && A.who < 0) {
        A.who = +b.dataset.o;
        who();
        save();
      }
    };
  }
  function crown(k) {
    if (k !== undefined) A.win = k;
    const d = A.win >= 0;
    $('#fan').classList.toggle('done', d);
    $$('#fan button').forEach((b, j) => {
      b.classList.toggle('w', j === A.win);
      b.setAttribute('aria-pressed', j === A.win);
    });
    $('#vr').innerHTML = d
      ? `<p class="in" style="font-weight:900;font-size:1.550em;line-height:1.100">${FIN[A.win][0]}</p><div class="stars in" style="--i:1" role="img" aria-label="5/5">${star.repeat(5)}</div><p class="in" style="--i:2;margin-top:.5em;font-weight:600;font-size:1.130em;line-height:1.300">${x('vt')[A.win]}</p>`
      : `<p class="hint">${x('vh')}</p>`;
    save();
  }
  function unfold() {
    A.p = 1;
    $('#paper').classList.remove('ball');
    $('#ph3').hidden = true;
    $('#ev').innerHTML = x('e')
      .map(([n, w], k) => `<div class="in" style="--i:${k * 2 + 4}"><b>${n}</b><span>${w}</span></div>`)
      .join('');
    save();
  }
  function draw() {
    clearT();
    $('#scr').innerHTML = `<div class="s">${S[i]()}</div>`;
    $('#bars').innerHTML = S.map((_, k) => `<i><b style="width:${k <= i ? 100 : 0}%"></b></i>`).join('');
    if (ID[i] === 'count' && A.gd) {
      const s0 = performance.now(),
        n = $('#num'),
        f = (w) => {
          const p = Math.min(1, Math.max(0, w - s0 - 150) / 1300);
          n.textContent = Math.round(166 * (1 - (1 - p) ** 4));
          if (p < 1) cnt = requestAnimationFrame(f);
        };
      matchMedia('(prefers-reduced-motion:reduce)').matches
        ? (n.textContent = 166)
        : (cnt = requestAnimationFrame(f));
    }
    if (ID[i] === 'count' && !A.gd) {
      const e = $('.rng input'),
        u = () => {
          A.g = +e.value;
          $('#gn').textContent = A.g;
          place(1);
          const p = ((A.g - 1) / 299) * 100;
          $('.rng i').style.width = p + '%';
          $('.rng b').style.left = `calc(1.700em + (100% - 3.400em)*${p / 100})`;
        };
      e.oninput = u;
      u();
      $('#gb').onclick = () => step(1);
    }
    if (ID[i] === 'club') {
      const c = $('#club');
      turn();
      c.onclick = () => {
        A.f = A.f ? 0 : 1;
        turn();
        save();
      };
      c.onpointermove = (e) => {
        const b = c.getBoundingClientRect(),
          u = (e.clientX - b.left) / b.width - 0.5,
          v = (e.clientY - b.top) / b.height - 0.5;
        c.classList.add('mv');
        c.style.setProperty('--ry', u * 26 + 'deg');
        c.style.setProperty('--rx', -v * 18 + 'deg');
        c.style.setProperty('--gx', u * 70);
      };
      c.onpointerleave = c.onpointercancel = () => {
        c.classList.remove('mv');
        for (const k of ['--ry', '--rx', '--gx']) c.style.removeProperty(k);
      };
    }
    if (ID[i] === 'time') {
      const e = $('.rng input');
      e.oninput = () => {
        A.h = +e.value;
        hours();
      };
      hours();
    }
    if (ID[i] === 'rev') {
      says();
      $('#rk').onclick = (e) => {
        const b = e.target.closest('[data-r]');
        if (b) {
          A.r = +b.dataset.r;
          says();
        }
      };
    }
    if (ID[i] === 'month') {
      const e = $('.mb input');
      e.oninput = () => {
        A.m = +e.value;
        month();
        save(1);
      };
      e.onpointerdown = e.onpointermove = (v) => {
        if (v.type === 'pointermove' && !v.buttons) return;
        const b = e.getBoundingClientRect();
        A.m = Math.max(0, Math.min(11, Math.floor(((v.clientX - b.left) / b.width) * 12)));
        e.value = A.m;
        month();
        save(1);
      };
      month();
    }
    if (ID[i] === 'week') {
      week();
      $('#wk').onclick = (e) => {
        const b = e.target.closest('[data-w]');
        if (b) {
          A.w = +b.dataset.w;
          week();
        }
      };
    }
    if (ID[i] === 'dec')
      $('#dc').onclick = (e) => {
        const b = e.target.closest('[data-d]');
        if (b) {
          const k = +b.dataset.d;
          A.d = A.d === k ? -1 : k;
          $$('.dc').forEach((c, j) => c.setAttribute('aria-expanded', j === A.d));
        }
      };
    if (ID[i] === 'quiz') quiz();
    if (ID[i] === 'only') {
      deck();
      const d = $('#deck');
      let x0 = null,
        m = 0;
      const top = () => d.querySelector('button:not([aria-hidden])');
      d.onpointerdown = (e) => {
        x0 = e.clientX;
        m = 0;
        top().style.transition = 'none';
        d.setPointerCapture(e.pointerId);
      };
      d.onpointermove = (e) => {
        if (x0 === null) return;
        m = e.clientX - x0;
        top().style.transform = `translateX(${m}px) rotate(${m / 14 - 4}deg)`;
      };
      d.onpointerup = d.onpointercancel = () => {
        if (x0 === null) return;
        x0 = null;
        const b = top(),
          far = Math.abs(m) > 50 || Math.abs(m) < 6;
        b.style.transition = '';
        if (!far) {
          deck();
          return;
        }
        b.style.transform = `translateX(${m < 0 ? -130 : 130}%) rotate(${m < 0 ? -24 : 24}deg)`;
        b.style.opacity = 0;
        setTimeout(() => {
          od = (od + 1) % ONLY.length;
          deck();
          place();
        }, 240);
      };
      d.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          od = (od + 1) % ONLY.length;
          deck();
          place();
          top().focus();
        }
      };
    }
    if (ID[i] === 'who') who();
    if (ID[i] === 'crown') {
      crown();
      $('#fan').onclick = (e) => {
        const b = e.target.closest('[data-f]');
        if (b) crown(+b.dataset.f);
      };
    }
    if (ID[i] === 'paper') {
      $('#paper').onclick = unfold;
      if (A.p) unfold();
    }
    save();
  }
  function step(n) {
    if (i + n < 0) return;
    if (n > 0) {
      if (ID[i] === 'count' && !A.gd) {
        A.gd = 1;
        return draw();
      }
      if (ID[i] === 'quiz') {
        if (A.qa === null) return nudge('.ab');
        if (A.q < 2) {
          A.q++;
          A.qa = null;
          quiz();
          return save();
        }
      }
      if (ID[i] === 'who' && A.who < 0) return nudge('#opt');
      if (ID[i] === 'crown' && A.win < 0) return nudge('#fan');
      if (ID[i] === 'paper' && !A.p) return unfold();
    }
    if (i + n >= S.length) return show('share');
    i += n;
    draw();
  }
  function nudge(q) {
    const e = $(q);
    e.animate?.(
      [
        { transform: 'none' },
        { transform: 'translateX(-.6em)' },
        { transform: 'translateX(.6em)' },
        { transform: 'none' },
      ],
      { duration: 260 },
    );
  }
  function show(v) {
    if (v === 'story') {
      i = 0;
      od = 0;
      A = fresh();
    }
    view = v;
    clearT();
    tmr.forEach(clearTimeout);
    tmr = [];
    for (const k of ['land', 'load', 'story', 'share', 'dash']) $('#' + k).hidden = k !== v;
    scrollTo(0, 0);
    if (v === 'load') load();
    if (v === 'story') draw();
    if (v === 'share') {
      swatch();
      card($('#cv'), 1920);
    }
    if (v === 'dash') dash();
    save();
  }
  function swatch() {
    const w = $('#sw');
    w.ariaLabel = x('card');
    w.innerHTML = THEME.map(
      (c, k) =>
        `<button type="button" aria-label="${x('themes')[k]}" aria-pressed="${k === theme}" style="background-image:radial-gradient(circle at 35% 25%,${c[0]})"></button>`,
    ).join('');
    [...w.children].forEach(
      (b, k) =>
        (b.onclick = () => {
          theme = k;
          swatch();
          card($('#cv'), 1920);
          save();
        }),
    );
  }
  function load() {
    const u = $('#steps');
    u.innerHTML = t('st')
      .map(
        (s) =>
          `<li><i><svg viewBox="0 0 16 16" fill="none" stroke="#0a080d" stroke-width="3"><path d="M2 8l4 4 8-9"/></svg></i>${s}</li>`,
      )
      .join('');
    const li = [...u.children];
    li[0].className = 'on';
    li.forEach((e, k) =>
      tmr.push(
        setTimeout(
          () => {
            e.className = 'ok';
            if (li[k + 1]) li[k + 1].className = 'on';
            else tmr.push(setTimeout(() => show('story'), 450));
          },
          850 * (k + 1),
        ),
      ),
    );
  }
  function dash() {
    $$('[data-tab]').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === tab));
    $('#mn').innerHTML =
      tab === 'w'
        ? `<header><div><h1 class="big">${t('dh')}</h1><p>${t('dp')}</p></div><button type="button" class="cta" data-go="land">${t('nw')}</button></header><div class="yrs"><button type="button" class="yr on" data-go="story" aria-label="${t('play')} 2026" style="background-image:url(sun.jpg)"><b>2026</b><span>@${esc(name)}</span><i class="pl"><svg viewBox="0 0 24 24" fill="#0a080d"><path d="M4 2l18 10L4 22z"/></svg></i></button>${[
            [2025, 'moon'],
            [2024, 'lake'],
            [2023, 'field'],
          ]
            .map(
              ([y, p]) =>
                `<div class="yr off" style="background-image:url(${p}.jpg)"><b>${y}</b><span>${t('no')}</span></div>`,
            )
            .join('')}</div>`
        : `<header><div><h1 class="big">${t('sh2')}</h1><p>${t('sp2')}</p></div></header><div class="mon">${MO.map((n, k) => `<div class="${n === 25 ? 'hot' : ''}">${n}<i style="height:${(n / 25) * 82}%"></i>${t('mo')[k]}</div>`).join('')}</div><div class="kp">${[166, 262, 37, L === 'tr' ? '3,81' : '3.81'].map((n, k) => `<p><b>${n}</b>${t('k')[k]}</p>`).join('')}</div><div class="fx">${x(
            'fx',
          )
            .map(([a, b]) => `<p><b>${a}</b>${b}</p>`)
            .join('')}</div>`;
  }
  const im = {};
  const img = (s) =>
    (im[s] ??= new Promise((r, j) => {
      const x = new Image();
      x.onload = () => r(x);
      x.onerror = j;
      x.src = s;
    }));
  async function card(c, H) {
    const W = 1080;
    c.width = W;
    c.height = H;
    const x = c.getContext('2d'),
      sq = H < 1500;
    await Promise.all(['900 italic 80px Fig', '800 40px Fig'].map((f) => document.fonts.load(f, 'ığşİ A')));
    const wn = Math.max(0, A.win),
      P = await Promise.all([FIN[wn], ...FIN.filter((_, k) => k !== wn)].map((f) => img(f[1])));
    x.fillStyle = '#0a080d';
    x.fillRect(0, 0, W, H);
    const o = (cx, cy, r, s, dx, dy) => {
      const g = x.createRadialGradient(cx + dx * r, cy + dy * r, 0, cx, cy, r * 1.25);
      s.forEach(([p, q]) => g.addColorStop(p, q));
      x.fillStyle = g;
      x.beginPath();
      x.arc(cx, cy, r, 0, 7);
      x.fill();
    };
    const sp = (k, q) => THEME[theme][k].split(',').map((c, j) => [q[j], c]),
      Aa = sp(0, [0, 0.26, 0.5, 0.72, 1]),
      Bb = sp(1, [0, 0.3, 0.6, 1]);
    o(1010, sq ? 60 : 210, sq ? 330 : 430, Bb, -0.3, 0.4);
    o(60, H * (sq ? 0.98 : 0.9), sq ? 400 : 560, Aa, 0.1, -0.6);
    o(1060, H * (sq ? 1.02 : 0.97), sq ? 270 : 360, Bb, -0.2, -0.5);
    const n = x.createPattern(await grain(), 'repeat');
    x.globalCompositeOperation = 'overlay';
    x.globalAlpha = 0.34;
    x.fillStyle = n;
    x.fillRect(0, 0, W, H);
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';
    const tx = (s, px, py, sz, col, f = '900 italic', ls = -0.035, al = 'left') => {
        x.font = `${f} ${sz}px Fig`;
        x.letterSpacing = ls * sz + 'px';
        x.textAlign = al;
        x.fillStyle = col;
        x.fillText(s, px, py);
      },
      up = (s) => s.toLocaleUpperCase(L),
      LI = '#dcfb4d';
    const fit = (s, sz, w) => {
      x.font = `900 italic ${sz}px Fig`;
      x.letterSpacing = -0.035 * sz + 'px';
      return Math.min(sz, (sz * w) / x.measureText(s).width);
    };
    const m = 72,
      h = sq ? 118 : 196,
      y0 = sq ? 192 : 330;
    tx('movieswrapped', m, sq ? 74 : 130, sq ? 38 : 46, '#fff', '900', -0.03);
    tx('2026', W - m, sq ? 74 : 130, sq ? 38 : 46, LI, '900 italic', -0.02, 'right');
    const a = up(t('card1')),
      b = up(t('card2'));
    tx(a, m, y0, fit(a, h, W - 2 * m), '#fff');
    tx(b, m, y0 + h * (L === 'tr' ? 1.02 : 0.92), fit(b, h, W - 2 * m), LI);
    const pw = sq ? 170 : 296,
      ph = pw * 1.5,
      py = sq ? 352 : 600,
      gap = sq ? 20 : 24;
    P.forEach((p, k) => {
      const px = m + k * (pw + gap);
      x.save();
      x.shadowColor = 'rgba(0,0,0,.6)';
      x.shadowBlur = 40;
      x.beginPath();
      x.roundRect(px, py, pw, ph, 20);
      x.fillStyle = '#000';
      x.fill();
      x.shadowBlur = 0;
      x.clip();
      const s = Math.max(pw / p.width, ph / p.height);
      x.drawImage(p, px + (pw - p.width * s) / 2, py + (ph - p.height * s) / 2, p.width * s, p.height * s);
      x.restore();
      if (!k) {
        x.strokeStyle = LI;
        x.lineWidth = sq ? 7 : 10;
        x.beginPath();
        x.roundRect(px, py, pw, ph, 20);
        x.stroke();
      }
    });
    const st = [
      ['166', t('k')[0]],
      ['262', t('k')[1]],
      ['37', t('k')[2]],
    ];
    if (sq)
      st.forEach(([q, w], k) => {
        const yy = 420 + k * 118;
        tx(q, W - m, yy, 88, k === 2 ? LI : '#fff', '900 italic', -0.04, 'right');
        tx(w, W - m, yy + 30, 28, '#fff', '800', 0, 'right');
      });
    else
      st.forEach(([q, w], k) => {
        const px = m + k * 320;
        tx(q, px, 1262, 158, k === 2 ? LI : '#fff', '900 italic', -0.06);
        tx(w, px + 6, 1322, 42, '#fff', '800', 0);
      });
    const pa = up(t('pa').join(' ')),
      pz = fit(pa, sq ? 108 : 150, W - 2 * m);
    x.save();
    x.translate(m, sq ? 800 : 1560);
    x.rotate(-0.05);
    tx(pa, 0, 0, pz, '#fff');
    x.restore();
    tx('@' + name, m, H - (sq ? 62 : 150), sq ? 38 : 48, '#fff', '800', 0);
    tx('movieswrapped.com', W - m, H - (sq ? 62 : 150), sq ? 32 : 40, '#fff', '700', 0, 'right');
  }
  let gr;
  function grain() {
    return (gr ??= img(
      getComputedStyle(document.documentElement)
        .getPropertyValue('--n')
        .trim()
        .slice(4, -1)
        .replace(/"/g, ''),
    ));
  }
  const msg = (s) => {
    $('#msg').textContent = s;
  };
  async function dl(H, f) {
    try {
      const d = await window.claude?.use?.('downloads');
      if (!d) return msg(t('nosave'));
      const c = document.createElement('canvas');
      await card(c, H);
      const bl = await new Promise((r) => c.toBlob(r, 'image/png'));
      await d.save({ filename: f, data: bl });
      msg(t('saved'));
    } catch (e) {
      msg(t('nosave'));
    }
  }
  function text() {
    document.documentElement.lang = L;
    $$('[data-t]').forEach((e) => {
      e.textContent = t(e.dataset.t);
    });
    $$('[data-lang]').forEach((e) => {
      e.textContent = L === 'en' ? 'TR' : 'EN';
      e.ariaLabel = L === 'en' ? 'Türkçe' : 'English';
    });
    $$('[data-n]').forEach((e) => {
      e.ariaLabel = t(e.dataset.n > 0 ? 'next' : 'prev');
    });
    $('#close').ariaLabel = t('close');
    $('#cv').ariaLabel = '@' + name + ' 2026';
    $('#tw').href =
      'https://twitter.com/intent/tweet?text=' +
      encodeURIComponent(
        L === 'tr'
          ? '2026’da 166 film izledim. 37’sini benden başka kimse izlememiş.'
          : '166 films in 2026. 37 of them nobody else watched.',
      ) +
      '&url=' +
      encodeURIComponent(URL_);
  }
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]'),
      b = e.target.closest('[data-tab]');
    if (g) show(g.dataset.go);
    if (b) {
      tab = b.dataset.tab;
      dash();
    }
    if (e.target.closest('[data-lang]')) {
      L = L === 'en' ? 'tr' : 'en';
      text();
      save();
    }
  });
  $('#form').onsubmit = (e) => {
    e.preventDefault();
    name = $('#user').value.trim().replace(/^@/, '') || 'semihmutsuz';
    show('load');
  };
  $('#close').onclick = () => show('dash');
  $('#d916').onclick = () => dl(1920, 'movieswrapped-2026-story.png');
  $('#d11').onclick = () => dl(1080, 'movieswrapped-2026-square.png');
  $('#cp').onclick = () =>
    navigator.clipboard.writeText(URL_).then(
      () => msg(t('copied')),
      () => msg(t('nocopy')),
    );
  let dn = 0,
    sx = 0;
  $$('.nv').forEach((b) => {
    b.onpointerdown = (e) => {
      dn = Date.now();
      sx = e.clientX;
    };
    b.onclick = (e) => {
      if (e.detail === 0) return step(+b.dataset.n);
      const d = e.clientX - sx;
      if (Math.abs(d) > 40) return step(d < 0 ? 1 : -1);
      if (Date.now() - dn < 350) step(+b.dataset.n);
    };
  });
  $$('.side').forEach((b) => {
    b.onclick = () => step(+b.dataset.n);
  });
  addEventListener('keydown', (e) => {
    if (view !== 'story' || e.target.type === 'range') return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'Escape') show('dash');
  });
  const hot = window.claude?.hot;
  function save(q) {
    place(q === 1);
    hot?.snapshot?.(() => ({
      L,
      view: view === 'load' ? 'land' : view,
      i,
      name,
      tab,
      A,
      theme,
      u: $('#user').value,
    }));
  }
  $('#user').oninput = save;
  const start = (d) => {
    if (d?.L) {
      L = d.L;
      name = d.name;
      tab = d.tab;
      $('#user').value = d.u;
    }
    text();
    if (d?.theme) theme = d.theme;
    if (d?.view === 'story' && !S[d.i]) d.i = 0;
    if (d?.view && d.view !== 'land') {
      show(d.view);
      A = { ...fresh(), ...d.A };
      if (d.view === 'story') {
        i = d.i;
        draw();
      }
      if (d.view === 'share') card($('#cv'), 1920);
    }
  };
  hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
  window.__mw = {
    ID,
    A: () => A,
    show,
    step,
    go: (n) => {
      i = n;
      draw();
    },
    lang: (l) => {
      L = l;
      text();
    },
  };
}
