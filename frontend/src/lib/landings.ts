import type { Metadata } from 'next';

import { OG_LANDING_IMAGE, SITE_URL } from '@/lib/seo';

/**
 * Indexable landing pages for "Letterboxd Wrapped" queries.
 *
 * English stays on /join while Netlify 302s `/` → `/join` (netlify.toml) through
 * the 1 Jan 2027 drop. On that day: set ENGLISH_LANDING_PATH to `/`, 301
 * `/join` → `/`, delete the 302, and rewrite the date sentences below.
 * The other language URLs stay.
 */
export const ENGLISH_LANDING_PATH = '/join';

export const LANDING_LOCALES = ['en', 'tr', 'zh-TW', 'es', 'id', 'pt-BR'] as const;

export type LandingLocale = (typeof LANDING_LOCALES)[number];

export const LANDING_PATHS: Record<LandingLocale, string> = {
  en: ENGLISH_LANDING_PATH,
  tr: '/tr',
  'zh-TW': '/zh-tw',
  es: '/es',
  id: '/id',
  'pt-BR': '/pt-br',
};

/** URL slug for every landing except English, which lives at /join. */
export const LANDING_SLUG: Record<Exclude<LandingLocale, 'en'>, string> = {
  tr: 'tr',
  'zh-TW': 'zh-tw',
  es: 'es',
  id: 'id',
  'pt-BR': 'pt-br',
};

/** BCP 47 tag for <html lang> and hreflang. */
export const HREFLANG: Record<LandingLocale, string> = {
  en: 'en',
  tr: 'tr',
  'zh-TW': 'zh-Hant-TW',
  es: 'es',
  id: 'id',
  'pt-BR': 'pt-BR',
};

const OG_LOCALE: Record<LandingLocale, string> = {
  en: 'en_US',
  tr: 'tr_TR',
  'zh-TW': 'zh_TW',
  es: 'es_ES',
  id: 'id_ID',
  'pt-BR': 'pt_BR',
};

export function landingFromSlug(slug: string): LandingLocale | null {
  for (const locale of LANDING_LOCALES) {
    if (locale === 'en') continue;
    if (LANDING_SLUG[locale] === slug) return locale;
  }
  return null;
}

/** Link preview image. Render the non-English ones with tools/wrapped-2026/og-landings.mjs. */
export function landingOgImage(locale: LandingLocale): string {
  return locale === 'en' ? OG_LANDING_IMAGE : `/assets/og-landing-${LANDING_SLUG[locale]}-1200x630.png`;
}

/** hreflang map relative to metadataBase. x-default is English. */
export function landingLanguages(): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const locale of LANDING_LOCALES) {
    languages[HREFLANG[locale]] = LANDING_PATHS[locale];
  }
  languages['x-default'] = LANDING_PATHS.en;
  return languages;
}

type LandingSection = { heading: string; paragraphs: string[] };
type LandingFaq = { question: string; answer: string };
type LandingLink = { href: string; label: string };

export type LandingCopy = {
  metaTitle: string;
  description: string;
  languageName: string;
  shortLabel: string;
  kicker: string;
  h1: string;
  tagline: string;
  lede: string;
  sections: LandingSection[];
  faqLabel: string;
  faqs: LandingFaq[];
  guidesLabel: string;
  guideLinks: LandingLink[];
  languagesLabel: string;
  privacyLabel: string;
  disclaimer: string;
  alternateName: string[];
};

const UPLOAD = `${SITE_URL}/upload`;
const YIR = 'https://letterboxd.com/yir/';

function english(): LandingCopy {
  const JOIN = `${SITE_URL}${LANDING_PATHS.en}`;
  return {
    metaTitle: 'Letterboxd Wrapped 2026 — where it is and when',
    description:
      'Movies Wrapped works now with a public Letterboxd username. No CSV export needed. Official Letterboxd Wrapped emails on 4 January. Free and fan-made.',
    languageName: 'English',
    shortLabel: 'EN',
    kicker: 'Free · fan-made · works now',
    h1: 'Letterboxd Wrapped 2026',
    tagline: 'Your 2026, wrapped.',
    lede:
      'Letterboxd Wrapped is Letterboxd’s own year in review. Movies Wrapped is a separate, free, fan-made wrap. It is not affiliated with Letterboxd, and it never asks for your Letterboxd password.',
    sections: [
      {
        heading: 'Where is Letterboxd Wrapped?',
        paragraphs: [
          `The official year in review is inside Letterboxd. In the app, open Profile, then Stats, then Summaries. On the web, the same page is ${YIR}. Movies Wrapped is the fan-made one, and this page is it.`,
        ],
      },
      {
        heading: 'When does Letterboxd Wrapped come out?',
        paragraphs: [
          'Letterboxd’s 2026 Year in Review FAQ says the personal summary emails go out on 4 January 2027 (US time). A personalized email needs at least 10 films logged in the diary for that year, and Call Sheet notifications left on. A watch without a diary date does not count.',
          'Movies Wrapped’s fan-made 2026 wrap is available from 1 January 2027. It works now with a public Letterboxd username. No CSV export is needed. That wrap is not from Letterboxd.',
        ],
      },
      {
        heading: 'How do I get a 2026 wrap?',
        paragraphs: [
          `Movies Wrapped works now. Open ${SITE_URL}/year and enter a public Letterboxd username. No CSV export is needed. It is free, there is no Movies Wrapped account, and your Letterboxd password is never asked. If that username does not have a wrap yet, join at ${JOIN}.`,
          `A full-history dossier, built from a ZIP you export yourself, is separate and stays at ${UPLOAD}. Compare Movies Wrapped with the official Year in Review at ${SITE_URL}/letterboxd-wrapped-alternatives.`,
        ],
      },
    ],
    faqLabel: 'Frequently asked questions',
    faqs: [
      {
        question: 'Where is Letterboxd Wrapped?',
        answer: `Letterboxd’s official year in review is in the Letterboxd app under Profile → Stats → Summaries, and on the web at ${YIR}. The free fan-made Movies Wrapped works now at ${SITE_URL}/year with a public Letterboxd username. Movies Wrapped is not the official Letterboxd Wrapped.`,
      },
      {
        question: 'When does Letterboxd Wrapped come out?',
        answer:
          'Letterboxd’s 2026 Year in Review FAQ says the official Wrapped emails go out on 4 January 2027 (US time). You need at least 10 diary films that year, and Call Sheet notifications on, to get that email. Movies Wrapped’s own 2026 wrap is available from 1 January 2027 with a public Letterboxd username. No CSV export is needed.',
      },
      {
        question: 'Can I see Letterboxd Wrapped early?',
        answer: `Letterboxd does not send the official email early. Movies Wrapped, an independent fan-made wrap, works now from 1 January 2027 with a public Letterboxd username at ${SITE_URL}/year. No CSV export is needed. It is not Letterboxd’s wrap and it does not use your Letterboxd password. If that username has no wrap yet, join at ${JOIN}.`,
      },
      {
        question: 'What is the Letterboxd year in review?',
        answer: `The Letterboxd year in review is Letterboxd’s official summary of your diary. Open it in the app at Profile → Stats → Summaries, or on the web at ${YIR}. Movies Wrapped is a separate fan-made recap.`,
      },
      {
        question: 'Is there a Letterboxd Wrapped alternative?',
        answer: `Yes. Movies Wrapped works now with a public Letterboxd username. No CSV export is needed. Compare it with the official Year in Review and CSV-export tools at ${SITE_URL}/letterboxd-wrapped-alternatives. Start at ${JOIN}. It is not affiliated with, endorsed by, or sponsored by Letterboxd.`,
      },
      {
        question: 'How do I get Movies Wrapped 2026?',
        answer: `Open ${SITE_URL}/year and enter a public Letterboxd username. No CSV export is needed. If that username has no wrap yet, join at ${JOIN}. It is free. Movies Wrapped is not affiliated with Letterboxd.`,
      },
    ],
    guidesLabel: 'Guides',
    guideLinks: [
      { href: '/letterboxd-wrapped', label: 'Letterboxd Wrapped, explained' },
      { href: '/letterboxd-wrapped-alternatives', label: 'Letterboxd Wrapped alternatives' },
      { href: '/export-letterboxd-data', label: 'How to export your Letterboxd data' },
      { href: '/cinema-scale', label: 'What the cinema scale score measures' },
    ],
    languagesLabel: 'Languages',
    privacyLabel: 'Privacy',
    disclaimer:
      'Movies Wrapped is free, fan-made, and not affiliated with Letterboxd. Letterboxd is a trademark of its owner.',
    alternateName: [
      'Letterboxd Wrapped',
      'Letterboxd Wrapped 2026',
      'Letterboxd year in review',
      'Letterboxd Wrapped alternative',
    ],
  };
}

function turkish(): LandingCopy {
  const JOIN = `${SITE_URL}${LANDING_PATHS.tr}`;
  return {
    metaTitle: 'Letterboxd Wrapped 2026 — nerede ve ne zaman',
    description:
      'Movies Wrapped herkese açık Letterboxd kullanıcı adıyla şimdi çalışır. CSV gerekmez. Resmi Letterboxd Wrapped 4 Ocak’ta e-postalanır. Ücretsiz ve hayran yapımı.',
    languageName: 'Türkçe',
    shortLabel: 'TR',
    kicker: 'Ücretsiz · hayran yapımı · şimdi açık',
    h1: 'Letterboxd Wrapped 2026',
    tagline: '2026 özetin geliyor.',
    lede:
      'Letterboxd Wrapped, Letterboxd’in kendi yıl özetidir. Movies Wrapped ayrı, ücretsiz ve hayran yapımı bir özettir. Letterboxd ile bağlantılı değildir ve Letterboxd şifreni istemez.',
    sections: [
      {
        heading: 'Letterboxd Wrapped nerede?',
        paragraphs: [
          `Resmi yıl özeti Letterboxd’in içinde. Uygulamada Profile, sonra Stats, sonra Summaries. Web’de aynı sayfa ${YIR}. Hayran yapımı olan Movies Wrapped bu sitede.`,
        ],
      },
      {
        heading: 'Letterboxd Wrapped ne zaman çıkar?',
        paragraphs: [
          'Letterboxd’un 2026 Year in Review SSS’i, kişisel özet e-postalarının 4 Ocak 2027’de (ABD saati) çıkacağını yazar. Kişisel e-posta için o yıl günlüğe en az 10 film işlenmiş olmalı ve Call Sheet bildirimleri açık kalmalıdır. Tarihi olmayan bir izleme sayılmaz.',
          'Movies Wrapped’in hayran yapımı 2026 özeti 1 Ocak 2027’den itibaren açıktır. Herkese açık Letterboxd kullanıcı adıyla şimdi çalışır. CSV dışa aktarımı gerekmez. O özet Letterboxd’den gelmez.',
        ],
      },
      {
        heading: '2026 özetini nasıl alırım?',
        paragraphs: [
          `Movies Wrapped şimdi çalışır. ${SITE_URL}/year adresini aç ve herkese açık Letterboxd kullanıcı adını yaz. CSV dışa aktarımı gerekmez. Ücretsizdir, Movies Wrapped hesabı yoktur ve Letterboxd şifren istenmez. O kullanıcı adı için henüz özet yoksa ${JOIN} adresinden katıl.`,
          `Tüm geçmişinin dosyasını, kendin indirdiğin bir ZIP’ten kurmak ayrıdır ve ${UPLOAD} adresinde durur. Karşılaştırma: ${SITE_URL}/letterboxd-wrapped-alternatifleri.`,
        ],
      },
    ],
    faqLabel: 'Sıkça sorulan sorular',
    faqs: [
      {
        question: 'Letterboxd Wrapped nerede?',
        answer: `Letterboxd’in resmi yıl özeti uygulamada Profile → Stats → Summaries altında, web’de ise ${YIR} adresindedir. Ücretsiz ve hayran yapımı Movies Wrapped, herkese açık Letterboxd kullanıcı adıyla ${SITE_URL}/year adresinde şimdi çalışır. Movies Wrapped, resmi Letterboxd Wrapped değildir.`,
      },
      {
        question: 'Letterboxd Wrapped ne zaman çıkar?',
        answer:
          'Letterboxd’un 2026 Year in Review SSS’i, resmi Wrapped e-postalarının 4 Ocak 2027’de (ABD saati) çıkacağını yazar. O e-posta için o yıl en az 10 günlük filmi ve açık Call Sheet bildirimi gerekir. Movies Wrapped’in kendi 2026 özeti 1 Ocak 2027’den itibaren herkese açık Letterboxd kullanıcı adıyla kullanılabilir. CSV dışa aktarımı gerekmez.',
      },
      {
        question: 'Letterboxd Wrapped’i erken görebilir miyim?',
        answer: `Letterboxd resmi e-postayı erken göndermez. Bağımsız ve hayran yapımı Movies Wrapped, 1 Ocak 2027’den itibaren ${SITE_URL}/year adresinde herkese açık Letterboxd kullanıcı adıyla şimdi çalışır. CSV dışa aktarımı gerekmez. Bu, Letterboxd’in özeti değildir ve Letterboxd şifreni kullanmaz. O kullanıcı adı için henüz özet yoksa ${JOIN} adresinden katıl.`,
      },
      {
        question: 'Letterboxd yıl özeti nedir?',
        answer: `Letterboxd yıl özeti, günlüğünün resmi özetidir. Uygulamada Profile → Stats → Summaries, web’de ${YIR}. Movies Wrapped bundan ayrı, hayran yapımı bir özettir.`,
      },
      {
        question: 'Letterboxd Wrapped alternatifi var mı?',
        answer: `Evet. Movies Wrapped herkese açık Letterboxd kullanıcı adıyla şimdi çalışır. CSV dışa aktarımı gerekmez. Resmi Year in Review ve CSV araçlarıyla karşılaştırması: ${SITE_URL}/letterboxd-wrapped-alternatifleri. Başlamak için ${JOIN}. Letterboxd ile bağlantılı değildir, onaylı veya sponsorlu değildir.`,
      },
      {
        question: 'Movies Wrapped 2026’ya nasıl katılırım?',
        answer: `${SITE_URL}/year adresini aç ve herkese açık Letterboxd kullanıcı adını yaz. CSV dışa aktarımı gerekmez. O kullanıcı adı için henüz özet yoksa ${JOIN} adresinden katıl. Ücretsizdir. Movies Wrapped, Letterboxd ile bağlantılı değildir.`,
      },
    ],
    guidesLabel: 'Rehberler',
    guideLinks: [
      { href: '/letterboxd-wrapped-nedir', label: 'Letterboxd Wrapped açıklaması' },
      { href: '/letterboxd-wrapped-alternatifleri', label: 'Letterboxd Wrapped alternatifleri' },
      { href: '/letterboxd-verisi-disa-aktarma', label: 'Letterboxd verisini dışa aktarma' },
      { href: '/sinema-olcegi', label: 'Sinema ölçeği neyi ölçer?' },
    ],
    languagesLabel: 'Diller',
    privacyLabel: 'Gizlilik',
    disclaimer:
      'Movies Wrapped ücretsizdir, hayran yapımıdır ve Letterboxd ile bağlantılı değildir. Letterboxd, sahibinin ticari markasıdır.',
    alternateName: ['Letterboxd Wrapped', 'Letterboxd Wrapped nedir', 'Letterboxd Wrapped ne zaman', 'Letterboxd Wrapped nerede'],
  };
}

function traditionalChinese(): LandingCopy {
  const JOIN = `${SITE_URL}${LANDING_PATHS['zh-TW']}`;
  return {
    metaTitle: 'Letterboxd Wrapped 2026 — 在哪裡、什麼時候',
    description:
      'Movies Wrapped 現在就能用公開的 Letterboxd 使用者名稱開啟。不必匯出 CSV。官方 Letterboxd Wrapped 在 1 月 4 日寄出。免費、影迷自製。',
    languageName: '繁體中文',
    shortLabel: '繁中',
    kicker: '免費 · 影迷自製 · 現在可用',
    h1: 'Letterboxd Wrapped 2026',
    tagline: '你的 2026，一份回顧。',
    lede:
      'Letterboxd Wrapped 是 Letterboxd 官方的年度回顧。Movies Wrapped 是另一回事：免費、影迷自製，和 Letterboxd 沒有關係，也不會問你的 Letterboxd 密碼。',
    sections: [
      {
        heading: 'Letterboxd Wrapped 在哪裡？',
        paragraphs: [
          `官方年度回顧在 Letterboxd 裡面。App 路徑是個人檔案（Profile）→ 統計（Stats）→ 摘要（Summaries）。網頁版在 ${YIR}。影迷自製的 Movies Wrapped 就是這個網站。`,
        ],
      },
      {
        heading: 'Letterboxd Wrapped 什麼時候出？',
        paragraphs: [
          'Letterboxd 的 2026 Year in Review 常見問題寫，個人回顧信會在 2027 年 1 月 4 日（美國時間）寄出。個人化信件需要該年日記至少記錄 10 部電影，而且 Call Sheet 通知要開著。沒有日記日期的觀看不算。',
          'Movies Wrapped 的影迷自製 2026 回顧從 2027 年 1 月 1 日起可用。現在就能用公開的 Letterboxd 使用者名稱開啟。不必匯出 CSV。那份回顧不是 Letterboxd 做的。',
        ],
      },
      {
        heading: '怎麼拿到 2026 的回顧？',
        paragraphs: [
          `Movies Wrapped 現在就能用。打開 ${SITE_URL}/year，輸入公開的 Letterboxd 使用者名稱。不必匯出 CSV。免費，沒有 Movies Wrapped 帳號，也不會要 Letterboxd 密碼。若該名稱還沒有回顧，到 ${JOIN} 加入。`,
          `若要一份涵蓋整個匯出檔的紀錄，那是另一件事，在 ${UPLOAD}，用你自己下載的 ZIP。比較頁：${SITE_URL}/letterboxd-wrapped-alternatives。`,
        ],
      },
    ],
    faqLabel: '常見問題',
    faqs: [
      {
        question: 'Letterboxd Wrapped 在哪裡？',
        answer: `Letterboxd 官方年度回顧在 App 的個人檔案（Profile）→ 統計（Stats）→ 摘要（Summaries），網頁版在 ${YIR}。免費、影迷自製的 Movies Wrapped 現在就能在 ${SITE_URL}/year 用公開的 Letterboxd 使用者名稱開啟。Movies Wrapped 不是官方的 Letterboxd Wrapped。`,
      },
      {
        question: 'Letterboxd Wrapped 什麼時候出？',
        answer:
          'Letterboxd 的 2026 Year in Review 常見問題寫，官方 Wrapped 信件會在 2027 年 1 月 4 日（美國時間）寄出。要收到那封信，該年日記至少要有 10 部電影，而且 Call Sheet 通知要開著。Movies Wrapped 自己的 2026 回顧從 2027 年 1 月 1 日起可用，只需公開的 Letterboxd 使用者名稱。不必匯出 CSV。',
      },
      {
        question: '可以提早看 Letterboxd Wrapped 嗎？',
        answer: `Letterboxd 不會提早寄官方信。獨立的影迷自製版 Movies Wrapped 從 2027 年 1 月 1 日起，可在 ${SITE_URL}/year 用公開的 Letterboxd 使用者名稱開啟。不必匯出 CSV。那不是 Letterboxd 的回顧，也不會用到你的 Letterboxd 密碼。若該名稱還沒有回顧，到 ${JOIN} 加入。`,
      },
      {
        question: 'Letterboxd 年度回顧是什麼？',
        answer: `Letterboxd 年度回顧是 Letterboxd 對你日記的官方摘要。App：個人檔案（Profile）→ 統計（Stats）→ 摘要（Summaries）。網頁：${YIR}。Movies Wrapped 是另一份影迷自製的回顧。`,
      },
      {
        question: '有 Letterboxd Wrapped 的替代嗎？',
        answer: `有。Movies Wrapped 現在就能用公開的 Letterboxd 使用者名稱開啟。不必匯出 CSV。和官方 Year in Review、CSV 工具的比較在 ${SITE_URL}/letterboxd-wrapped-alternatives。從 ${JOIN} 開始。它和 Letterboxd 無關，沒有得到認可，也沒有接受贊助。`,
      },
      {
        question: '怎麼取得 Movies Wrapped 2026？',
        answer: `打開 ${SITE_URL}/year，輸入公開的 Letterboxd 使用者名稱。不必匯出 CSV。若該名稱還沒有回顧，到 ${JOIN} 加入。免費。Movies Wrapped 與 Letterboxd 無關。`,
      },
    ],
    guidesLabel: '說明（英文）',
    guideLinks: [
      { href: '/letterboxd-wrapped', label: 'Letterboxd Wrapped 說明（英文）' },
      { href: '/letterboxd-wrapped-alternatives', label: 'Letterboxd Wrapped 替代方案（英文）' },
      { href: '/export-letterboxd-data', label: '如何匯出 Letterboxd 資料（英文）' },
      { href: '/cinema-scale', label: '電影尺度分數在量什麼（英文）' },
    ],
    languagesLabel: '語言',
    privacyLabel: '隱私權',
    disclaimer: 'Movies Wrapped 免費、影迷自製，與 Letterboxd 無關，亦未獲其認可或贊助。Letterboxd 是其所有者的商標。',
    alternateName: ['Letterboxd Wrapped', 'Letterboxd 年度回顧', 'Letterboxd Wrapped 2026'],
  };
}

function spanish(): LandingCopy {
  const JOIN = `${SITE_URL}${LANDING_PATHS.es}`;
  return {
    metaTitle: 'Letterboxd Wrapped 2026 — dónde está y cuándo sale',
    description:
      'Movies Wrapped funciona ya con un usuario público de Letterboxd. No hace falta exportar un CSV. El Wrapped oficial sale el 4 de enero. Gratis y hecho por fans.',
    languageName: 'Español',
    shortLabel: 'ES',
    kicker: 'Gratis · hecho por fans · ya disponible',
    h1: 'Letterboxd Wrapped 2026',
    tagline: 'Tu 2026, en un resumen.',
    lede:
      'Letterboxd Wrapped es el resumen del año de Letterboxd. Movies Wrapped es otra cosa: gratis, hecho por fans, sin relación con Letterboxd y sin pedir tu contraseña de Letterboxd.',
    sections: [
      {
        heading: '¿Dónde está Letterboxd Wrapped?',
        paragraphs: [
          `El resumen oficial está dentro de Letterboxd. En la app: Perfil, luego Estadísticas, luego Resúmenes (Profile → Stats → Summaries). En la web es ${YIR}. Movies Wrapped, el de los fans, es esta página.`,
        ],
      },
      {
        heading: '¿Cuándo sale Letterboxd Wrapped?',
        paragraphs: [
          'Las preguntas frecuentes del Year in Review 2026 de Letterboxd dicen que los correos con el resumen personal salen el 4 de enero de 2027 (hora de EE. UU.). El correo personal pide al menos 10 películas registradas en el diario ese año, y las notificaciones de Call Sheet activadas. Ver una película sin fecha en el diario no cuenta.',
          'El resumen de 2026 hecho por fans de Movies Wrapped está disponible desde el 1 de enero de 2027. Funciona ya con un usuario público de Letterboxd. No hace falta exportar un CSV. Ese resumen no lo envía Letterboxd.',
        ],
      },
      {
        heading: '¿Cómo consigo el resumen de 2026?',
        paragraphs: [
          `Movies Wrapped funciona ya. Abre ${SITE_URL}/year y escribe un usuario público de Letterboxd. No hace falta exportar un CSV. Es gratis, no hay cuenta de Movies Wrapped y no se pide la contraseña de Letterboxd. Si ese usuario aún no tiene resumen, apúntate en ${JOIN}.`,
          `Un dossier de todo el historial, armado con un ZIP que exportas tú, es aparte y está en ${UPLOAD}. Comparación: ${SITE_URL}/letterboxd-wrapped-alternatives.`,
        ],
      },
    ],
    faqLabel: 'Preguntas frecuentes',
    faqs: [
      {
        question: '¿Dónde está Letterboxd Wrapped?',
        answer: `El resumen oficial de Letterboxd está en la app, en Perfil → Estadísticas → Resúmenes (Profile → Stats → Summaries), y en la web en ${YIR}. Movies Wrapped, gratis y hecho por fans, funciona ya en ${SITE_URL}/year con un usuario público de Letterboxd. Movies Wrapped no es el Letterboxd Wrapped oficial.`,
      },
      {
        question: '¿Cuándo sale Letterboxd Wrapped?',
        answer:
          'Las preguntas frecuentes del Year in Review 2026 de Letterboxd dicen que los correos oficiales de Wrapped salen el 4 de enero de 2027 (hora de EE. UU.). Para recibir ese correo hacen falta al menos 10 películas en el diario ese año y las notificaciones de Call Sheet activadas. El resumen de 2026 de Movies Wrapped está disponible desde el 1 de enero de 2027 con un usuario público de Letterboxd. No hace falta exportar un CSV.',
      },
      {
        question: '¿Puedo ver Letterboxd Wrapped antes?',
        answer: `Letterboxd no adelanta el correo oficial. Movies Wrapped, un resumen independiente hecho por fans, funciona ya desde el 1 de enero de 2027 en ${SITE_URL}/year con un usuario público de Letterboxd. No hace falta exportar un CSV. No es el resumen de Letterboxd y no usa tu contraseña. Si ese usuario aún no tiene resumen, apúntate en ${JOIN}.`,
      },
      {
        question: '¿Qué es el resumen del año de Letterboxd?',
        answer: `El resumen del año de Letterboxd es el repaso oficial de tu diario. En la app: Perfil → Estadísticas → Resúmenes. En la web: ${YIR}. Movies Wrapped es un resumen distinto, hecho por fans.`,
      },
      {
        question: '¿Hay una alternativa a Letterboxd Wrapped?',
        answer: `Sí. Movies Wrapped funciona ya con un usuario público de Letterboxd. No hace falta exportar un CSV. Compáralo con el Year in Review oficial y las herramientas CSV en ${SITE_URL}/letterboxd-wrapped-alternatives. Empieza en ${JOIN}. No está afiliado, respaldado ni patrocinado por Letterboxd.`,
      },
      {
        question: '¿Cómo consigo Movies Wrapped 2026?',
        answer: `Abre ${SITE_URL}/year y escribe un usuario público de Letterboxd. No hace falta exportar un CSV. Si ese usuario aún no tiene resumen, apúntate en ${JOIN}. Es gratis. Movies Wrapped no está afiliado a Letterboxd.`,
      },
    ],
    guidesLabel: 'Guías (en inglés)',
    guideLinks: [
      { href: '/letterboxd-wrapped', label: 'Letterboxd Wrapped, explicado (inglés)' },
      { href: '/letterboxd-wrapped-alternatives', label: 'Alternativas a Letterboxd Wrapped (inglés)' },
      { href: '/export-letterboxd-data', label: 'Cómo exportar tus datos de Letterboxd (inglés)' },
      { href: '/cinema-scale', label: 'Qué mide la escala de cine (inglés)' },
    ],
    languagesLabel: 'Idiomas',
    privacyLabel: 'Privacidad',
    disclaimer:
      'Movies Wrapped es gratis, está hecho por fans y no está afiliado a Letterboxd. Letterboxd es una marca de su propietario.',
    alternateName: ['Letterboxd Wrapped', 'Letterboxd resumen del año', 'Letterboxd Wrapped 2026'],
  };
}

function indonesian(): LandingCopy {
  const JOIN = `${SITE_URL}${LANDING_PATHS.id}`;
  return {
    metaTitle: 'Letterboxd Wrapped 2026 — di mana dan kapan',
    description:
      'Movies Wrapped langsung jalan dengan username Letterboxd publik. Tidak perlu ekspor CSV. Letterboxd Wrapped resmi keluar 4 Januari. Gratis dan buatan penggemar.',
    languageName: 'Bahasa Indonesia',
    shortLabel: 'ID',
    kicker: 'Gratis · buatan penggemar · sudah bisa dipakai',
    h1: 'Letterboxd Wrapped 2026',
    tagline: '2026-mu, dirangkum.',
    lede:
      'Letterboxd Wrapped adalah ringkasan tahun resmi dari Letterboxd. Movies Wrapped itu hal lain: gratis, buatan penggemar, tidak terkait dengan Letterboxd, dan tidak pernah minta kata sandi Letterboxd-mu.',
    sections: [
      {
        heading: 'Letterboxd Wrapped ada di mana?',
        paragraphs: [
          `Ringkasan resmi ada di dalam Letterboxd. Di aplikasi: Profil, lalu Statistik, lalu Ringkasan (Profile → Stats → Summaries). Di web, halamannya ${YIR}. Movies Wrapped, yang buatan penggemar, adalah situs ini.`,
        ],
      },
      {
        heading: 'Letterboxd Wrapped kapan rilis?',
        paragraphs: [
          'FAQ Year in Review 2026 dari Letterboxd menyebut email ringkasan personal terkirim pada 4 Januari 2027 (waktu AS). Email personal butuh minimal 10 film yang dicatat di diary pada tahun itu, dan notifikasi Call Sheet yang tetap nyala. Menonton tanpa tanggal diary tidak dihitung.',
          'Ringkasan 2026 buatan penggemar dari Movies Wrapped tersedia mulai 1 Januari 2027. Langsung jalan dengan username Letterboxd publik. Tidak perlu ekspor CSV. Ringkasan itu bukan dari Letterboxd.',
        ],
      },
      {
        heading: 'Bagaimana cara mendapat ringkasan 2026?',
        paragraphs: [
          `Movies Wrapped langsung jalan. Buka ${SITE_URL}/year dan ketik username Letterboxd yang publik. Tidak perlu ekspor CSV. Gratis, tidak ada akun Movies Wrapped, dan kata sandi Letterboxd tidak diminta. Kalau username itu belum punya ringkasan, daftar di ${JOIN}.`,
          `Dossier seluruh riwayat, yang dibuat dari ZIP yang kamu unduh sendiri, itu terpisah dan ada di ${UPLOAD}. Perbandingan: ${SITE_URL}/letterboxd-wrapped-alternatives.`,
        ],
      },
    ],
    faqLabel: 'Pertanyaan yang sering diajukan',
    faqs: [
      {
        question: 'Letterboxd Wrapped ada di mana?',
        answer: `Ringkasan tahun resmi Letterboxd ada di aplikasi, di Profil → Statistik → Ringkasan (Profile → Stats → Summaries), dan di web pada ${YIR}. Movies Wrapped yang gratis dan buatan penggemar langsung jalan di ${SITE_URL}/year dengan username Letterboxd publik. Movies Wrapped bukan Letterboxd Wrapped resmi.`,
      },
      {
        question: 'Letterboxd Wrapped kapan keluar?',
        answer:
          'FAQ Year in Review 2026 dari Letterboxd menyebut email resmi Wrapped terkirim pada 4 Januari 2027 (waktu AS). Email itu butuh minimal 10 film di diary pada tahun itu dan notifikasi Call Sheet yang aktif. Ringkasan 2026 Movies Wrapped tersedia mulai 1 Januari 2027 dengan username Letterboxd publik. Tidak perlu ekspor CSV.',
      },
      {
        question: 'Bisakah saya melihat Letterboxd Wrapped lebih awal?',
        answer: `Letterboxd tidak mengirim email resmi lebih awal. Movies Wrapped, ringkasan independen buatan penggemar, langsung jalan mulai 1 Januari 2027 di ${SITE_URL}/year dengan username Letterboxd publik. Tidak perlu ekspor CSV. Itu bukan ringkasan Letterboxd dan tidak memakai kata sandimu. Kalau username itu belum punya ringkasan, daftar di ${JOIN}.`,
      },
      {
        question: 'Apa itu ringkasan tahun Letterboxd?',
        answer: `Ringkasan tahun Letterboxd adalah rangkuman resmi diary-mu. Di aplikasi: Profil → Statistik → Ringkasan. Di web: ${YIR}. Movies Wrapped adalah rangkuman terpisah buatan penggemar.`,
      },
      {
        question: 'Ada alternatif Letterboxd Wrapped?',
        answer: `Ada. Movies Wrapped langsung jalan dengan username Letterboxd publik. Tidak perlu ekspor CSV. Bandingkan dengan Year in Review resmi dan alat CSV di ${SITE_URL}/letterboxd-wrapped-alternatives. Mulai di ${JOIN}. Tidak berafiliasi, tidak direstui, dan tidak disponsori Letterboxd.`,
      },
      {
        question: 'Bagaimana cara mendapat Movies Wrapped 2026?',
        answer: `Buka ${SITE_URL}/year dan ketik username Letterboxd yang publik. Tidak perlu ekspor CSV. Kalau username itu belum punya ringkasan, daftar di ${JOIN}. Gratis. Movies Wrapped tidak berafiliasi dengan Letterboxd.`,
      },
    ],
    guidesLabel: 'Panduan (bahasa Inggris)',
    guideLinks: [
      { href: '/letterboxd-wrapped', label: 'Penjelasan Letterboxd Wrapped (Inggris)' },
      { href: '/letterboxd-wrapped-alternatives', label: 'Alternatif Letterboxd Wrapped (Inggris)' },
      { href: '/export-letterboxd-data', label: 'Cara mengekspor data Letterboxd (Inggris)' },
      { href: '/cinema-scale', label: 'Apa yang diukur skor cinema scale (Inggris)' },
    ],
    languagesLabel: 'Bahasa',
    privacyLabel: 'Privasi',
    disclaimer:
      'Movies Wrapped gratis, buatan penggemar, dan tidak berafiliasi dengan Letterboxd. Letterboxd adalah merek dagang pemiliknya.',
    alternateName: ['Letterboxd Wrapped', 'Letterboxd Wrapped 2026', 'ringkasan tahun Letterboxd'],
  };
}

function portugueseBrazil(): LandingCopy {
  const JOIN = `${SITE_URL}${LANDING_PATHS['pt-BR']}`;
  return {
    metaTitle: 'Letterboxd Wrapped 2026 — onde está e quando sai',
    description:
      'O Movies Wrapped funciona agora com um usuário público do Letterboxd. Não precisa exportar CSV. O Wrapped oficial sai em 4 de janeiro. Grátis e feito por fãs.',
    languageName: 'Português',
    shortLabel: 'PT',
    kicker: 'Grátis · feito por fãs · já disponível',
    h1: 'Letterboxd Wrapped 2026',
    tagline: 'Seu 2026, em uma retrospectiva.',
    lede:
      'O Letterboxd Wrapped é a retrospectiva oficial do Letterboxd. O Movies Wrapped é outra coisa: grátis, feito por fãs, sem ligação com o Letterboxd e sem pedir a sua senha do Letterboxd.',
    sections: [
      {
        heading: 'Onde está o Letterboxd Wrapped?',
        paragraphs: [
          `A retrospectiva oficial fica dentro do Letterboxd. No app: Perfil, depois Estatísticas, depois Resumos (Profile → Stats → Summaries). Na web é ${YIR}. O Movies Wrapped, o dos fãs, é esta página.`,
        ],
      },
      {
        heading: 'Quando sai o Letterboxd Wrapped?',
        paragraphs: [
          'O FAQ do Year in Review 2026 do Letterboxd diz que os e-mails com o resumo pessoal saem em 4 de janeiro de 2027 (horário dos EUA). O e-mail personalizado pede pelo menos 10 filmes registrados no diário naquele ano, e as notificações do Call Sheet ligadas. Assistir sem data no diário não conta.',
          'A retrospectiva de 2026 feita por fãs do Movies Wrapped está disponível desde 1 de janeiro de 2027. Funciona agora com um usuário público do Letterboxd. Não precisa exportar CSV. Essa retrospectiva não vem do Letterboxd.',
        ],
      },
      {
        heading: 'Como eu recebo a retrospectiva de 2026?',
        paragraphs: [
          `O Movies Wrapped funciona agora. Abra ${SITE_URL}/year e digite um usuário público do Letterboxd. Não precisa exportar CSV. É grátis, não há conta do Movies Wrapped e a senha do Letterboxd não é pedida. Se esse usuário ainda não tiver retrospectiva, entre em ${JOIN}.`,
          `Um dossiê do histórico inteiro, montado com um ZIP que você mesmo exporta, é separado e fica em ${UPLOAD}. Comparação: ${SITE_URL}/letterboxd-wrapped-alternatives.`,
        ],
      },
    ],
    faqLabel: 'Perguntas frequentes',
    faqs: [
      {
        question: 'Onde está o Letterboxd Wrapped?',
        answer: `A retrospectiva oficial do Letterboxd fica no app, em Perfil → Estatísticas → Resumos (Profile → Stats → Summaries), e na web em ${YIR}. O Movies Wrapped, grátis e feito por fãs, funciona agora em ${SITE_URL}/year com um usuário público do Letterboxd. O Movies Wrapped não é o Letterboxd Wrapped oficial.`,
      },
      {
        question: 'Quando sai o Letterboxd Wrapped?',
        answer:
          'O FAQ do Year in Review 2026 do Letterboxd diz que os e-mails oficiais do Wrapped saem em 4 de janeiro de 2027 (horário dos EUA). Esse e-mail pede pelo menos 10 filmes no diário naquele ano e as notificações do Call Sheet ligadas. A retrospectiva de 2026 do Movies Wrapped está disponível desde 1 de janeiro de 2027 com um usuário público do Letterboxd. Não precisa exportar CSV.',
      },
      {
        question: 'Dá para ver o Letterboxd Wrapped antes?',
        answer: `O Letterboxd não adianta o e-mail oficial. O Movies Wrapped, uma retrospectiva independente feita por fãs, funciona agora desde 1 de janeiro de 2027 em ${SITE_URL}/year com um usuário público do Letterboxd. Não precisa exportar CSV. Não é a retrospectiva do Letterboxd e não usa a sua senha. Se esse usuário ainda não tiver retrospectiva, entre em ${JOIN}.`,
      },
      {
        question: 'O que é a retrospectiva do ano do Letterboxd?',
        answer: `A retrospectiva do ano do Letterboxd é o resumo oficial do seu diário. No app: Perfil → Estatísticas → Resumos. Na web: ${YIR}. O Movies Wrapped é uma retrospectiva separada, feita por fãs.`,
      },
      {
        question: 'Existe uma alternativa ao Letterboxd Wrapped?',
        answer: `Sim. O Movies Wrapped funciona agora com um usuário público do Letterboxd. Não precisa exportar CSV. Compare com o Year in Review oficial e as ferramentas CSV em ${SITE_URL}/letterboxd-wrapped-alternatives. Comece em ${JOIN}. Não é afiliado, endossado nem patrocinado pelo Letterboxd.`,
      },
      {
        question: 'Como eu recebo o Movies Wrapped 2026?',
        answer: `Abra ${SITE_URL}/year e digite um usuário público do Letterboxd. Não precisa exportar CSV. Se esse usuário ainda não tiver retrospectiva, entre em ${JOIN}. É grátis. O Movies Wrapped não tem ligação com o Letterboxd.`,
      },
    ],
    guidesLabel: 'Guias (em inglês)',
    guideLinks: [
      { href: '/letterboxd-wrapped', label: 'Letterboxd Wrapped explicado (inglês)' },
      { href: '/letterboxd-wrapped-alternatives', label: 'Alternativas ao Letterboxd Wrapped (inglês)' },
      { href: '/export-letterboxd-data', label: 'Como exportar seus dados do Letterboxd (inglês)' },
      { href: '/cinema-scale', label: 'O que a escala de cinema mede (inglês)' },
    ],
    languagesLabel: 'Idiomas',
    privacyLabel: 'Privacidade',
    disclaimer:
      'O Movies Wrapped é grátis, feito por fãs e não tem ligação com o Letterboxd. Letterboxd é uma marca do seu dono.',
    alternateName: ['Letterboxd Wrapped', 'retrospectiva Letterboxd', 'Letterboxd Wrapped 2026'],
  };
}

const COPY: Record<LandingLocale, LandingCopy> = {
  en: english(),
  tr: turkish(),
  'zh-TW': traditionalChinese(),
  es: spanish(),
  id: indonesian(),
  'pt-BR': portugueseBrazil(),
};

export function getLanding(locale: LandingLocale): LandingCopy {
  return COPY[locale];
}

export function landingMetadata(locale: LandingLocale): Metadata {
  const copy = getLanding(locale);
  const path = LANDING_PATHS[locale];
  return {
    metadataBase: new URL(SITE_URL),
    title: { absolute: copy.metaTitle },
    description: copy.description,
    alternates: { canonical: path, languages: landingLanguages() },
    openGraph: {
      type: 'website',
      url: `${SITE_URL}${path}`,
      siteName: 'Movies Wrapped',
      title: copy.metaTitle,
      description: copy.description,
      locale: OG_LOCALE[locale],
      images: [{ url: landingOgImage(locale), width: 1200, height: 630, alt: copy.h1 }],
    },
    twitter: {
      card: 'summary_large_image',
      title: copy.metaTitle,
      description: copy.description,
      images: [landingOgImage(locale)],
    },
    robots: { index: true, follow: true },
  };
}

export function landingJsonLd(locale: LandingLocale) {
  const copy = getLanding(locale);
  const url = `${SITE_URL}${LANDING_PATHS[locale]}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: 'Movies Wrapped',
        description: copy.description,
        inLanguage: LANDING_LOCALES.map((item) => HREFLANG[item]),
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'Movies Wrapped',
        url: SITE_URL,
        logo: `${SITE_URL}/assets/favicon-512x512.png`,
        description: copy.disclaimer,
      },
      {
        '@type': 'WebApplication',
        '@id': `${SITE_URL}/#webapp`,
        name: 'Movies Wrapped',
        alternateName: copy.alternateName,
        url: SITE_URL,
        description: copy.description,
        disambiguatingDescription: copy.disclaimer,
        applicationCategory: 'EntertainmentApplication',
        operatingSystem: 'Any',
        inLanguage: HREFLANG[locale],
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
        },
      },
      {
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        url,
        inLanguage: HREFLANG[locale],
        isPartOf: { '@id': `${SITE_URL}/#website` },
        mainEntity: copy.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: { '@type': 'Answer', text: faq.answer },
        })),
      },
    ],
  };
}
