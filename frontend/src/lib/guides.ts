import type { Metadata } from 'next';

import { catalogs } from '@/i18n/catalogs';
import type { Locale } from '@/i18n/locales';
import { LANDING_PATHS } from '@/lib/landings';
import { OG_LANDING_IMAGE, SITE_URL } from '@/lib/seo';

export const GUIDE_SLUGS = [
  'letterboxd-wrapped',
  'letterboxd-wrapped-alternatives',
  'export-letterboxd-data',
  'cinema-scale',
] as const;

export type GuideSlug = (typeof GUIDE_SLUGS)[number];

/** The guides are the only pages with a URL per language, so Turkish
 *  search can index them. English keeps the original slugs. */
export const GUIDE_PATHS: Record<GuideSlug, Record<Locale, string>> = {
  'letterboxd-wrapped': { en: '/letterboxd-wrapped', tr: '/letterboxd-wrapped-nedir' },
  'letterboxd-wrapped-alternatives': {
    en: '/letterboxd-wrapped-alternatives',
    tr: '/letterboxd-wrapped-alternatifleri',
  },
  'export-letterboxd-data': { en: '/export-letterboxd-data', tr: '/letterboxd-verisi-disa-aktarma' },
  'cinema-scale': { en: '/cinema-scale', tr: '/sinema-olcegi' },
};

/** Which guide (and language) a pathname is, if any. */
export function guideForPath(pathname: string): { slug: GuideSlug; locale: Locale } | null {
  const path = pathname.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';
  for (const slug of GUIDE_SLUGS) {
    for (const locale of ['en', 'tr'] as const) {
      if (GUIDE_PATHS[slug][locale] === path) return { slug, locale };
    }
  }
  return null;
}

/** hreflang map for a guide, relative to metadataBase. */
export function guideLanguages(slug: GuideSlug): Record<string, string> {
  return { en: GUIDE_PATHS[slug].en, tr: GUIDE_PATHS[slug].tr, 'x-default': GUIDE_PATHS[slug].en };
}

export const GUIDE_SITEMAP_PRIORITY: Record<GuideSlug, number> = {
  'letterboxd-wrapped': 0.8,
  'letterboxd-wrapped-alternatives': 0.8,
  'export-letterboxd-data': 0.7,
  'cinema-scale': 0.7,
};

// Full datetimes with a timezone: Google's Rich Results Test flags a bare date as invalid.
export const GUIDE_PUBLISHED = '2026-10-12T00:00:00+03:00';
export const GUIDE_UPDATED = '2027-01-01T00:00:00+03:00';

type GuideSection = { heading: string; paragraphs: string[] };
type GuideFaq = { question: string; answer: string };
type GuideStep = { name: string; text: string };

export type GuideCopy = {
  metaTitle: string;
  description: string;
  kicker: string;
  h1: string;
  breadcrumb: string;
  lede: string;
  sections: GuideSection[];
  howTo?: { name: string; steps: GuideStep[] };
  faqs: GuideFaq[];
  disclaimer: string;
};

const LETTERBOXD_DATA_URL = 'https://letterboxd.com/settings/data/';

function disclaimer(locale: Locale): string {
  return locale === 'tr'
    ? 'Movies Wrapped ücretsizdir, hayran yapımıdır ve Letterboxd ile bağlantılı değildir. Letterboxd, sahibinin ticari markasıdır. Resmi yıl özeti Letterboxd’dedir.'
    : 'Movies Wrapped is free, fan-made, and not affiliated with Letterboxd. Letterboxd is a trademark of its owner. The official year-in-review lives on Letterboxd.';
}

function catalogFaq(locale: Locale, key: 'data' | 'free' | 'csv'): GuideFaq {
  const questionKey = `landing.faq.${key}.question` as const;
  const answerKey = `landing.faq.${key}.answer` as const;
  return {
    question: catalogs[locale][questionKey],
    answer: catalogs[locale][answerKey],
  };
}

function englishGuides(): Record<GuideSlug, GuideCopy> {
  return {
    'letterboxd-wrapped': {
      metaTitle: 'Letterboxd Wrapped 2026: where it is and when it comes out',
      description:
        'Letterboxd Wrapped is the official January recap (10 diary films, email on January 4). Movies Wrapped works now with a public username. No CSV export needed.',
      kicker: 'Independent guide',
      h1: 'Letterboxd Wrapped 2026',
      breadcrumb: 'Letterboxd Wrapped',
      lede:
        'Letterboxd Wrapped is Letterboxd’s own year-in-review. Movies Wrapped is a separate, free, fan-made wrap. The 2026 wrap works now with a public Letterboxd username; no CSV export is needed. They answer different questions, and only one of them is official.',
      sections: [
        {
          heading: 'The official recap',
          paragraphs: [
            'Letterboxd’s help center tells members to open the app, go to Profile, then Stats, then Summaries, and load the latest year or an older one. On the website the same summaries are at https://letterboxd.com/yir/.',
            'That help article says Call Sheet notification settings have to allow those emails, and that a personalized email requires at least 10 films logged in the diary for that year. Letterboxd’s 2026 Year in Review FAQ (https://letterboxd.com/journal/2026-year-in-review-faq/) puts this year’s personal summary on 4 January 2027 (US time), and the community results on 12 January. Watching a film without a diary date is not the same as logging it.',
            'On 2 January 2026 Letterboxd posted that the 2025 Wrapped emails were going out. That January drop is the official product. Movies Wrapped does not send it and does not replace it.',
          ],
        },
        {
          heading: 'Where to open it',
          paragraphs: [
            'The official recap is in the Letterboxd app: Profile, then Stats, then Summaries. On the web it is https://letterboxd.com/yir/. Movies Wrapped, the fan-made wrap, works now at https://movieswrapped.com/year with a public Letterboxd username. A side-by-side comparison is at https://movieswrapped.com/letterboxd-wrapped-alternatives.',
          ],
        },
        {
          heading: 'What Movies Wrapped adds',
          paragraphs: [
            'From 1 January 2027, Movies Wrapped works now. Open https://movieswrapped.com/year and enter a public Letterboxd username. No CSV export is needed. It is free, there is no Movies Wrapped account, and it does not ask for your Letterboxd password. The wrap is a story you can share as cards. If that username does not have a wrap yet, join at https://movieswrapped.com/join. Movies Wrapped is not affiliated with Letterboxd.',
            'A full-history dossier is separate. Export your Letterboxd data and upload the ZIP, or the CSV files inside it, at https://movieswrapped.com/upload. The dossier covers the history in that file: counts, ratings, directors, actors, genres, countries, review analysis, and a cinema-scale score. Review bodies and the full film list stay on your device.',
          ],
        },
        {
          heading: 'Which one to open',
          paragraphs: [
            'Use Letterboxd when you want the official year-in-review, the January email, or the summaries inside the Letterboxd app.',
            'Use Movies Wrapped when you want the fan-made 2026 wrap now, with a public username and no CSV export, when you logged fewer than 10 films this year, or when you want a breakdown of a full export rather than a single diary year.',
          ],
        },
      ],
      faqs: [
        {
          question: 'Where is Letterboxd Wrapped?',
          answer:
            'Letterboxd’s official year in review is in the Letterboxd app under Profile → Stats → Summaries, and on the web at https://letterboxd.com/yir/. The free fan-made Movies Wrapped works now at https://movieswrapped.com/year with a public Letterboxd username. If that username has no wrap yet, join at https://movieswrapped.com/join. Movies Wrapped is not the official Letterboxd Wrapped.',
        },
        {
          question: 'When does Letterboxd Wrapped come out?',
          answer:
            'Letterboxd’s 2026 Year in Review FAQ says the personal summary emails go out on 4 January 2027 (US time). You need Call Sheet notifications turned on, and at least 10 films logged in your diary for that year, to receive the email. Movies Wrapped’s own 2026 wrap is available from 1 January 2027 with a public Letterboxd username. No CSV export is needed.',
        },
        {
          question: 'Can I see Letterboxd Wrapped early?',
          answer:
            'Letterboxd does not send the official email early. Movies Wrapped, an independent fan-made wrap, works now from 1 January 2027 with a public Letterboxd username at https://movieswrapped.com/year. No CSV export is needed. It does not use your Letterboxd password. A full export can also be uploaded at https://movieswrapped.com/upload.',
        },
        {
          question: 'Is there a Letterboxd Wrapped alternative?',
          answer:
            'Yes. Movies Wrapped works now with a public Letterboxd username. No CSV export is needed. Compare it with the official Year in Review and CSV-export tools at https://movieswrapped.com/letterboxd-wrapped-alternatives. It is not affiliated with, endorsed by, or sponsored by Letterboxd.',
        },
        {
          question: 'Is Movies Wrapped the official Letterboxd Wrapped?',
          answer:
            'No. Movies Wrapped is free and fan-made. It is not affiliated with, endorsed by, or sponsored by Letterboxd.',
        },
        catalogFaq('en', 'data'),
      ],
      disclaimer: disclaimer('en'),
    },
    'letterboxd-wrapped-alternatives': {
      metaTitle: 'Letterboxd Wrapped alternatives 2026',
      description:
        'Movies Wrapped works now with a public Letterboxd username. No CSV export needed. Official Letterboxd Year in Review emails on 4 January 2027. Not affiliated with Letterboxd.',
      kicker: 'Comparison',
      h1: 'Letterboxd Wrapped alternatives',
      breadcrumb: 'Letterboxd Wrapped alternatives',
      lede:
        'Movies Wrapped works now with a public Letterboxd username. No CSV export is needed. It is a free, fan-made 2026 wrap with shareable story cards, available from 1 January 2027. Letterboxd’s official Year in Review follows on 4 January 2027. Movies Wrapped is not affiliated with Letterboxd.',
      sections: [
        {
          heading: 'Movies Wrapped, available now',
          paragraphs: [
            'Open https://movieswrapped.com/year and enter a public Letterboxd username. The 2026 wrap uses that public diary. You do not export a ZIP or CSV, and you do not share a Letterboxd password. If that username does not have a wrap yet, join at https://movieswrapped.com/join.',
            'The wrap is a story you can share as cards. It is available from 1 January 2027. Letterboxd’s official personal summary email follows on 4 January 2027. Movies Wrapped is free and fan-made. It is not affiliated with, endorsed by, or sponsored by Letterboxd.',
          ],
        },
        {
          heading: 'Official Letterboxd Year in Review',
          paragraphs: [
            'Letterboxd’s official year in review lives in the Letterboxd app under Profile → Stats → Summaries, and on the web at https://letterboxd.com/yir/. Letterboxd’s 2026 Year in Review FAQ (https://letterboxd.com/journal/2026-year-in-review-faq/) says the personal summary emails go out on 4 January 2027 (US time). A personalized email needs at least 10 films logged in the diary that year, and Call Sheet notifications left on.',
            'That January email is Letterboxd’s product. Movies Wrapped does not send it and does not replace it. Use Letterboxd when you want the official recap.',
          ],
        },
        {
          heading: 'CSV-export tools and other third-party wraps',
          paragraphs: [
            'Some third-party Letterboxd year recaps start from a ZIP or CSV you export yourself from Letterboxd Settings → Data. That export path still works on Movies Wrapped at https://movieswrapped.com/upload when you want a full-history dossier rather than the 2026 year wrap.',
            'The 2026 Movies Wrapped year wrap does not require that export. A public Letterboxd username is enough. This page does not rank other products. Check each tool’s own site for how it reads a diary, whether it needs a file upload, and whether it is affiliated with Letterboxd.',
          ],
        },
        {
          heading: 'Which one to open',
          paragraphs: [
            'Use Letterboxd when you want the official Year in Review or the 4 January email.',
            'Use Movies Wrapped when you want a fan-made 2026 wrap now, from a public username, with no CSV export, and with story cards you can share. Use the ZIP upload at https://movieswrapped.com/upload when you want a full-history dossier from a file you downloaded yourself.',
          ],
        },
      ],
      faqs: [
        {
          question: 'Is there a Letterboxd Wrapped alternative?',
          answer:
            'Yes. Movies Wrapped works now with a public Letterboxd username. No CSV export is needed. Open https://movieswrapped.com/year. It is not affiliated with, endorsed by, or sponsored by Letterboxd.',
        },
        {
          question: 'Do I need a CSV export to use Movies Wrapped?',
          answer:
            'No. The 2026 wrap works now with a public Letterboxd username. A ZIP or CSV export is only needed for the separate full-history dossier at https://movieswrapped.com/upload.',
        },
        {
          question: 'When does official Letterboxd Wrapped come out?',
          answer:
            'Letterboxd’s 2026 Year in Review FAQ says the personal summary emails go out on 4 January 2027 (US time). Movies Wrapped’s fan-made 2026 wrap is available from 1 January 2027.',
        },
        {
          question: 'Is Movies Wrapped affiliated with Letterboxd?',
          answer:
            'No. Movies Wrapped is free and fan-made. It is not affiliated with, endorsed by, or sponsored by Letterboxd. Letterboxd is a trademark of its owner.',
        },
        {
          question: 'Can I share my Movies Wrapped?',
          answer:
            'Yes. The 2026 wrap is a story you can share as cards, and a public wrap can be opened from a username link.',
        },
      ],
      disclaimer: disclaimer('en'),
    },
    'export-letterboxd-data': {
      metaTitle: 'Export Letterboxd Data | Movies Wrapped',
      description:
        'Export Letterboxd data from Settings → Data → Export Your Data, then upload the ZIP to Movies Wrapped. The phone app has no export; use a browser.',
      kicker: 'How-to',
      h1: 'How to export your Letterboxd data',
      breadcrumb: 'Export Letterboxd data',
      lede:
        'Letterboxd keeps the download on the website, not in the phone app. The reliable way into Movies Wrapped is that ZIP.',
      sections: [
        {
          heading: 'Use a browser, including on a phone',
          paragraphs: [
            `Sign in to Letterboxd on the web. The direct page is ${LETTERBOXD_DATA_URL}. The Letterboxd app does not include this export, so a phone has to use its browser.`,
          ],
        },
        {
          heading: 'Upload the whole export when you can',
          paragraphs: [
            'Letterboxd usually downloads a ZIP. Sometimes it emails the file instead. Upload that ZIP on Movies Wrapped, or upload the CSV files inside it. The full export produces the more complete dossier. A single CSV still works, with a narrower result.',
          ],
        },
      ],
      howTo: {
        name: 'Export your Letterboxd data and open Movies Wrapped',
        steps: [
          {
            name: 'Sign in on the web',
            text: 'Open Letterboxd in a browser. The mobile app has no data export.',
          },
          {
            name: 'Open Settings, then Data',
            text: `From your profile go to Settings, then the Data tab, or open ${LETTERBOXD_DATA_URL} directly.`,
          },
          {
            name: 'Choose Export Your Data',
            text: 'Click Export Your Data.',
          },
          {
            name: 'Confirm the export',
            text: 'Click Confirm when Letterboxd asks you to.',
          },
          {
            name: 'Save the ZIP',
            text: 'The file usually downloads. If it does not, check the email account on your Letterboxd profile.',
          },
          {
            name: 'Upload it to Movies Wrapped',
            text: 'On https://movieswrapped.com/upload drop the ZIP, the extracted folder, or the CSV files.',
          },
        ],
      },
      faqs: [
        {
          question: 'Why is there no export button in the Letterboxd app?',
          answer:
            'The Letterboxd app has no data export. Use a browser, including the browser on your phone, and open Settings → Data.',
        },
        {
          question: 'What if Letterboxd emails the file instead of downloading it?',
          answer:
            'Wait for that email and upload the ZIP it contains. Movies Wrapped does not read your inbox.',
        },
        catalogFaq('en', 'csv'),
        catalogFaq('en', 'free'),
        catalogFaq('en', 'data'),
      ],
      disclaimer: disclaimer('en'),
    },
    'cinema-scale': {
      metaTitle: 'Cinema Scale Score | Movies Wrapped',
      description:
        'The Movies Wrapped cinema scale is a 0–100 diversity score (cine_v2) across country, decade, language, volume, genre, and director. Popularity is not included.',
      kicker: 'Scoring',
      h1: 'What the cinema scale score measures',
      breadcrumb: 'Cinema scale',
      lede:
        'The cinema scale is a 0–100 number on your Movies Wrapped dossier. A higher score means the films in your export are spread across more countries, decades, languages, genres, and directors. It is not a grade for taste.',
      sections: [
        {
          heading: 'Six parts, one number',
          paragraphs: [
            'The current formula is named cine_v2. After films in the export are matched to public movie metadata, it reads six things:',
            'Geography: how films split across countries of origin, and whether one country dominates. Time: how they split across decades, and how far the typical release year sits from today. Languages: how they split across original languages, and whether one language dominates. Volume: how many films are in the export, with diminishing returns as the library grows. Genres: how evenly the genre tags are spread. Directors: whether viewing is concentrated in a few directors or spread out.',
            'Those parts combine into a single 0–100 score. The formula rewards spread. It does not reward liking a fixed set of films, writing long reviews, or matching anyone else’s list.',
          ],
        },
        {
          heading: 'Popularity stays out of the score',
          paragraphs: [
            'TMDB popularity is not an input to cine_v2. Popularity fades as a title ages, and mixing it into the score pushed nearly every library into the same high band. A mainstream-versus-niche reading, when the dossier shows one, is separate. It is not added back into the cinema scale.',
          ],
        },
      ],
      faqs: [
        {
          question: 'Does a high cinema scale mean better taste?',
          answer:
            'No. The score measures how spread out the library is. A tight focus on one country, decade, or director can be a real taste and still score lower.',
        },
        {
          question: 'Do popular films raise the cinema scale?',
          answer: 'No. Popularity is not part of cine_v2.',
        },
        {
          question: 'Will my number change?',
          answer:
            'It changes when the export changes. It can also change if Movies Wrapped publishes a new model version. The version attached to the score is the one that produced it. The current version is cine_v2.',
        },
        {
          question: 'Is this an official Letterboxd statistic?',
          answer:
            'No. Letterboxd does not publish this score. Movies Wrapped calculates it from your export.',
        },
      ],
      disclaimer: disclaimer('en'),
    },
  };
}

function turkishGuides(): Record<GuideSlug, GuideCopy> {
  return {
    'letterboxd-wrapped': {
      metaTitle: 'Letterboxd Wrapped 2026: nerede ve ne zaman',
      description:
        'Letterboxd Wrapped, resmi Ocak özetidir (yılda 10 günlük kaydı, e-posta 4 Ocak). Movies Wrapped herkese açık kullanıcı adıyla şimdi çalışır. CSV gerekmez.',
      kicker: 'Bağımsız rehber',
      h1: 'Letterboxd Wrapped 2026',
      breadcrumb: 'Letterboxd Wrapped',
      lede:
        'Letterboxd Wrapped, Letterboxd’in kendi yıl özetidir. Movies Wrapped ayrı, ücretsiz ve hayran yapımı bir özettir. 2026 özeti herkese açık Letterboxd kullanıcı adıyla şimdi çalışır; CSV dışa aktarımı gerekmez. İkisi farklı sorulara cevap verir ve yalnızca biri resmidir.',
      sections: [
        {
          heading: 'Resmi özet',
          paragraphs: [
            'Letterboxd yardım merkezi, uygulamada Profile → Stats → Summaries yolunu açıp son yılı veya daha eski bir yılı yüklemeyi söyler. Sitede aynı özetler https://letterboxd.com/yir/ adresindedir.',
            'Aynı yardım yazısı, Call Sheet bildirimlerinin açık olması gerektiğini ve kişisel e-posta için o yıl günlüğe en az 10 film kaydedilmiş olması gerektiğini yazar. Letterboxd’un 2026 Year in Review SSS’i (https://letterboxd.com/journal/2026-year-in-review-faq/) bu yılın kişisel özetini 4 Ocak 2027’ye (ABD saati), topluluk sonuçlarını 12 Ocak’a koyar. Tarihi olmayan bir izleme, günlük kaydı değildir.',
            'Letterboxd, 2 Ocak 2026’da 2025 Wrapped e-postalarının gönderildiğini duyurdu. O Ocak gönderimi resmi üründür. Movies Wrapped onu göndermez ve onun yerine geçmez.',
          ],
        },
        {
          heading: 'Nerede açılır?',
          paragraphs: [
            'Resmi özet Letterboxd uygulamasındadır: Profile, sonra Stats, sonra Summaries. Web’de https://letterboxd.com/yir/. Hayran yapımı Movies Wrapped, herkese açık Letterboxd kullanıcı adıyla https://movieswrapped.com/year adresinde şimdi çalışır. Karşılaştırma: https://movieswrapped.com/letterboxd-wrapped-alternatifleri.',
          ],
        },
        {
          heading: 'Movies Wrapped ne ekler?',
          paragraphs: [
            '1 Ocak 2027’den itibaren Movies Wrapped şimdi çalışır. https://movieswrapped.com/year adresini aç ve herkese açık Letterboxd kullanıcı adını yaz. CSV dışa aktarımı gerekmez. Ücretsizdir, Movies Wrapped hesabı yoktur ve Letterboxd şifren istenmez. Özet, kart olarak paylaşılabilen bir hikâyedir. O kullanıcı adı için henüz özet yoksa https://movieswrapped.com/tr adresinden katıl. Movies Wrapped, Letterboxd ile bağlantılı değildir.',
            'Tüm geçmişin dosyası ayrıdır. Letterboxd verini dışa aktar ve ZIP’i ya da içindeki CSV dosyalarını https://movieswrapped.com/upload adresine yükle. Dosya; sayılar, puanlar, yönetmenler, oyuncular, türler, ülkeler, inceleme analizi ve sinema ölçeği puanını kapsar. İnceleme metinleri ve tam film listesi cihazında kalır.',
          ],
        },
        {
          heading: 'Hangisini açmalı?',
          paragraphs: [
            'Resmi yıl özetini, Ocak e-postasını veya Letterboxd uygulamasındaki özetleri istiyorsanız Letterboxd’i kullanın.',
            'Herkese açık kullanıcı adıyla, CSV olmadan, hayran yapımı 2026 özetini şimdi istiyorsanız; bu yıl 10’dan az film kaydettiyseniz; veya tek bir yıl yerine tüm dışa aktarımın dökümünü istiyorsanız Movies Wrapped’i kullanın.',
          ],
        },
      ],
      faqs: [
        {
          question: 'Letterboxd Wrapped nerede?',
          answer:
            'Letterboxd’in resmi yıl özeti uygulamada Profile → Stats → Summaries altında, web’de ise https://letterboxd.com/yir/ adresindedir. Ücretsiz ve hayran yapımı Movies Wrapped, herkese açık Letterboxd kullanıcı adıyla https://movieswrapped.com/year adresinde şimdi çalışır. Movies Wrapped, resmi Letterboxd Wrapped değildir.',
        },
        {
          question: 'Letterboxd Wrapped ne zaman çıkar?',
          answer:
            'Letterboxd’un 2026 Year in Review SSS’i, kişisel özet e-postalarının 4 Ocak 2027’de (ABD saati) çıkacağını yazar. E-postayı almak için Call Sheet bildirimleri açık olmalı ve o yıl günlüğe en az 10 film kaydedilmiş olmalıdır. Movies Wrapped’in kendi 2026 özeti 1 Ocak 2027’den itibaren herkese açık Letterboxd kullanıcı adıyla kullanılabilir. CSV dışa aktarımı gerekmez.',
        },
        {
          question: 'Letterboxd Wrapped’i erken görebilir miyim?',
          answer:
            'Letterboxd resmi e-postayı erken göndermez. Bağımsız ve hayran yapımı Movies Wrapped, 1 Ocak 2027’den itibaren https://movieswrapped.com/year adresinde herkese açık Letterboxd kullanıcı adıyla şimdi çalışır. CSV dışa aktarımı gerekmez. Letterboxd şifreni kullanmaz. Tam dışa aktarım ayrıca https://movieswrapped.com/upload adresine yüklenebilir.',
        },
        {
          question: 'Letterboxd Wrapped alternatifi var mı?',
          answer:
            'Evet. Movies Wrapped herkese açık Letterboxd kullanıcı adıyla şimdi çalışır. CSV dışa aktarımı gerekmez. Resmi Year in Review ve CSV araçlarıyla karşılaştırması: https://movieswrapped.com/letterboxd-wrapped-alternatifleri. Letterboxd ile bağlantılı değildir, onaylı veya sponsorlu değildir.',
        },
        {
          question: 'Movies Wrapped, resmi Letterboxd Wrapped mı?',
          answer:
            'Hayır. Movies Wrapped ücretsizdir ve hayran yapımıdır. Letterboxd ile bağlantılı değildir, Letterboxd tarafından onaylanmaz ve sponsorluğu yoktur.',
        },
        catalogFaq('tr', 'data'),
      ],
      disclaimer: disclaimer('tr'),
    },
    'letterboxd-wrapped-alternatives': {
      metaTitle: 'Letterboxd Wrapped alternatifleri 2026',
      description:
        'Movies Wrapped herkese açık Letterboxd kullanıcı adıyla şimdi çalışır. CSV dışa aktarımı gerekmez. Resmi Year in Review 4 Ocak 2027’de. Letterboxd ile bağlantılı değildir.',
      kicker: 'Karşılaştırma',
      h1: 'Letterboxd Wrapped alternatifleri',
      breadcrumb: 'Letterboxd Wrapped alternatifleri',
      lede:
        'Movies Wrapped herkese açık Letterboxd kullanıcı adıyla şimdi çalışır. CSV dışa aktarımı gerekmez. Ücretsiz, hayran yapımı 2026 özetidir; kart olarak paylaşılır. 1 Ocak 2027’den itibaren açıktır. Letterboxd’un resmi Year in Review’u 4 Ocak 2027’dedir. Movies Wrapped, Letterboxd ile bağlantılı değildir.',
      sections: [
        {
          heading: 'Movies Wrapped, şimdi açık',
          paragraphs: [
            'https://movieswrapped.com/year adresini aç ve herkese açık Letterboxd kullanıcı adını yaz. 2026 özeti o kamu günlüğünü kullanır. ZIP veya CSV dışa aktarmazsın, Letterboxd şifresi paylaşmazsın. O kullanıcı adı için henüz özet yoksa https://movieswrapped.com/tr adresinden katıl.',
            'Özet, kart olarak paylaşılabilen bir hikâyedir. 1 Ocak 2027’den itibaren açıktır. Letterboxd’un resmi kişisel özet e-postası 4 Ocak 2027’dedir. Movies Wrapped ücretsizdir ve hayran yapımıdır. Letterboxd ile bağlantılı değildir, onaylı veya sponsorlu değildir.',
          ],
        },
        {
          heading: 'Resmi Letterboxd Year in Review',
          paragraphs: [
            'Letterboxd’un resmi yıl özeti uygulamada Profile → Stats → Summaries altındadır; web’de https://letterboxd.com/yir/. Letterboxd’un 2026 Year in Review SSS’i (https://letterboxd.com/journal/2026-year-in-review-faq/) kişisel özet e-postalarının 4 Ocak 2027’de (ABD saati) çıkacağını yazar. Kişisel e-posta için o yıl günlüğe en az 10 film işlenmiş olmalı ve Call Sheet bildirimleri açık kalmalıdır.',
            'O Ocak e-postası Letterboxd’un ürünüdür. Movies Wrapped onu göndermez ve onun yerine geçmez. Resmi özeti istiyorsanız Letterboxd’i kullanın.',
          ],
        },
        {
          heading: 'CSV dışa aktaran araçlar ve diğer üçüncü taraf özetler',
          paragraphs: [
            'Bazı üçüncü taraf Letterboxd yıl özetleri, Letterboxd Settings → Data’dan kendinizin indirdiği ZIP veya CSV ile başlar. Tüm geçmişin dosyasını istiyorsanız bu yol Movies Wrapped’de https://movieswrapped.com/upload adresinde durur.',
            '2026 Movies Wrapped yıl özeti o dışa aktarımı istemez. Herkese açık Letterboxd kullanıcı adı yeter. Bu sayfa diğer ürünleri sıralamaz. Her aracın günlüğü nasıl okuduğunu, dosya yükleyip yüklemediğini ve Letterboxd ile bağlantılı olup olmadığını kendi sitesinden kontrol edin.',
          ],
        },
        {
          heading: 'Hangisini açmalı?',
          paragraphs: [
            'Resmi Year in Review’u veya 4 Ocak e-postasını istiyorsanız Letterboxd’i kullanın.',
            'Herkese açık kullanıcı adıyla, CSV olmadan, şimdi açılan ve kart olarak paylaşılabilen hayran yapımı 2026 özetini istiyorsanız Movies Wrapped’i kullanın. Kendiniz indirdiğiniz dosyadan tüm geçmişin dökümünü istiyorsanız https://movieswrapped.com/upload adresindeki ZIP yüklemesini kullanın.',
          ],
        },
      ],
      faqs: [
        {
          question: 'Letterboxd Wrapped alternatifi var mı?',
          answer:
            'Evet. Movies Wrapped herkese açık Letterboxd kullanıcı adıyla şimdi çalışır. CSV dışa aktarımı gerekmez. https://movieswrapped.com/year adresini açın. Letterboxd ile bağlantılı değildir, onaylı veya sponsorlu değildir.',
        },
        {
          question: 'Movies Wrapped için CSV dışa aktarımı gerekir mi?',
          answer:
            'Hayır. 2026 özeti herkese açık Letterboxd kullanıcı adıyla şimdi çalışır. ZIP veya CSV yalnızca https://movieswrapped.com/upload adresindeki ayrı, tüm geçmiş dosyası için gerekir.',
        },
        {
          question: 'Resmi Letterboxd Wrapped ne zaman çıkar?',
          answer:
            'Letterboxd’un 2026 Year in Review SSS’i, kişisel özet e-postalarının 4 Ocak 2027’de (ABD saati) çıkacağını yazar. Movies Wrapped’in hayran yapımı 2026 özeti 1 Ocak 2027’den itibaren açıktır.',
        },
        {
          question: 'Movies Wrapped, Letterboxd ile bağlantılı mı?',
          answer:
            'Hayır. Movies Wrapped ücretsizdir ve hayran yapımıdır. Letterboxd ile bağlantılı değildir, onaylı veya sponsorlu değildir. Letterboxd, sahibinin ticari markasıdır.',
        },
        {
          question: 'Movies Wrapped’imi paylaşabilir miyim?',
          answer:
            'Evet. 2026 özeti kart olarak paylaşılabilen bir hikâyedir; kamu özeti kullanıcı adı bağlantısından açılabilir.',
        },
      ],
      disclaimer: disclaimer('tr'),
    },
    'export-letterboxd-data': {
      metaTitle: 'Letterboxd verisini dışa aktarma | Movies Wrapped',
      description:
        'Letterboxd verisini Settings → Data → Export Your Data ile indirin, ZIP’i Movies Wrapped’e yükleyin. Telefon uygulamasında dışa aktarma yok; tarayıcı kullanın.',
      kicker: 'Nasıl yapılır',
      h1: 'Letterboxd verisi nasıl dışa aktarılır?',
      breadcrumb: 'Letterboxd verisini dışa aktarma',
      lede:
        'Letterboxd indirmeyi web sitesinde tutar, telefon uygulamasında değil. Movies Wrapped’e girmenin güvenilir yolu o ZIP’tir.',
      sections: [
        {
          heading: 'Telefonda da tarayıcı kullanın',
          paragraphs: [
            `Letterboxd’e web’den giriş yapın. Doğrudan sayfa: ${LETTERBOXD_DATA_URL}. Letterboxd uygulamasında bu dışa aktarma yoktur; telefonda tarayıcı gerekir.`,
          ],
        },
        {
          heading: 'Mümkünse dışa aktarımın tamamını yükleyin',
          paragraphs: [
            'Letterboxd genelde bir ZIP indirir. Bazen dosyayı e-postayla gönderir. O ZIP’i Movies Wrapped’e yükleyin ya da içindeki CSV dosyalarını yükleyin. Tam dışa aktarım daha eksiksiz bir dosya üretir. Tek bir CSV de çalışır; sonuç daha dardır.',
          ],
        },
      ],
      howTo: {
        name: 'Letterboxd verisini dışa aktarıp Movies Wrapped’i açın',
        steps: [
          {
            name: 'Web’den giriş yapın',
            text: 'Letterboxd’i bir tarayıcıda açın. Mobil uygulamada veri dışa aktarma yoktur.',
          },
          {
            name: 'Settings, sonra Data',
            text: `Profilinizden Settings’e, oradan Data sekmesine gidin ya da doğrudan ${LETTERBOXD_DATA_URL} adresini açın.`,
          },
          {
            name: 'Export Your Data’yı seçin',
            text: 'Export Your Data’ya tıklayın.',
          },
          {
            name: 'Dışa aktarmayı onaylayın',
            text: 'Letterboxd sorduğunda Confirm’e tıklayın.',
          },
          {
            name: 'ZIP’i saklayın',
            text: 'Dosya genelde iner. İnmezse Letterboxd profilinizdeki e-posta kutusuna bakın.',
          },
          {
            name: 'Movies Wrapped’e yükleyin',
            text: 'https://movieswrapped.com/upload adresinde ZIP’i, açılmış klasörü veya CSV dosyalarını bırakın.',
          },
        ],
      },
      faqs: [
        {
          question: 'Letterboxd uygulamasında dışa aktarma neden yok?',
          answer:
            'Letterboxd uygulamasında veri dışa aktarma yoktur. Telefonun tarayıcısı dahil bir tarayıcı kullanın ve Settings → Data’yı açın.',
        },
        {
          question: 'Letterboxd dosyayı indirmez de e-postayla gönderirse?',
          answer:
            'O e-postayı bekleyin ve içindeki ZIP’i yükleyin. Movies Wrapped gelen kutunuzu okumaz.',
        },
        catalogFaq('tr', 'csv'),
        catalogFaq('tr', 'free'),
        catalogFaq('tr', 'data'),
      ],
      disclaimer: disclaimer('tr'),
    },
    'cinema-scale': {
      metaTitle: 'Sinema ölçeği puanı | Movies Wrapped',
      description:
        'Movies Wrapped sinema ölçeği, ülke, on yıl, dil, hacim, tür ve yönetmen üzerine kurulu 0–100 çeşitlilik puanıdır (cine_v2). Popülerlik puana girmez.',
      kicker: 'Puanlama',
      h1: 'Sinema ölçeği puanı neyi ölçer?',
      breadcrumb: 'Sinema ölçeği',
      lede:
        'Sinema ölçeği, Movies Wrapped dosyanızdaki 0–100 arası bir sayıdır. Yüksek puan, dışa aktarımdaki filmlerin daha fazla ülkeye, on yıla, dile, türe ve yönetmene yayıldığı anlamına gelir. Zevk notu değildir.',
      sections: [
        {
          heading: 'Altı parça, tek sayı',
          paragraphs: [
            'Güncel formülün adı cine_v2. Dışa aktarımdaki filmler kamu film metadatasıyla eşleştikten sonra altı şeye bakar:',
            'Coğrafya: filmlerin menşe ülkelere dağılımı ve tek bir ülkenin baskın olup olmadığı. Zaman: on yıllara dağılım ve tipik vizyon yılının bugünden ne kadar geride olduğu. Diller: orijinal dillere dağılım ve tek bir dilin baskın olup olmadığı. Hacim: dışa aktarımdaki film sayısı; kütüphane büyüdükçe katkısı azalır. Türler: tür etiketlerinin ne kadar dengeli yayıldığı. Yönetmenler: izlemenin birkaç yönetmende toplanması ya da yayılması.',
            'Bu parçalar tek bir 0–100 puanda birleşir. Formül yayılmayı ödüllendirir. Belirli filmleri sevmek, uzun inceleme yazmak veya başkasının listesine benzemek puanı yükseltmez.',
          ],
        },
        {
          heading: 'Popülerlik puana girmez',
          paragraphs: [
            'TMDB popülerliği cine_v2’nin girdisi değildir. Popülerlik, film eskidikçe düşer; onu puana katmak neredeyse her kütüphaneyi aynı yüksek banda itiyordu. Dosyada ana akım–niş okuması varsa o okuma ayrıdır. Sinema ölçeğine geri eklenmez.',
          ],
        },
      ],
      faqs: [
        {
          question: 'Yüksek sinema ölçeği daha iyi zevk mi demek?',
          answer:
            'Hayır. Puan, kütüphanenin ne kadar yayıldığını ölçer. Tek bir ülkeye, on yıla veya yönetmene odaklanmak gerçek bir zevk olabilir ve yine de daha düşük puan alabilir.',
        },
        {
          question: 'Popüler filmler sinema ölçeğini yükseltir mi?',
          answer: 'Hayır. Popülerlik cine_v2’nin parçası değildir.',
        },
        {
          question: 'Sayım değişir mi?',
          answer:
            'Dışa aktarım değişince değişir. Movies Wrapped yeni bir model sürümü yayınlarsa da değişebilir. Puanın üzerindeki sürüm, onu üreten sürümdür. Güncel sürüm cine_v2’dir.',
        },
        {
          question: 'Bu resmi bir Letterboxd istatistiği mi?',
          answer: 'Hayır. Letterboxd bu puanı yayınlamaz. Movies Wrapped, dışa aktarımınızdan hesaplar.',
        },
      ],
      disclaimer: disclaimer('tr'),
    },
  };
}

const guidesByLocale: Record<Locale, Record<GuideSlug, GuideCopy>> = {
  en: englishGuides(),
  tr: turkishGuides(),
};

export function getGuide(locale: Locale, slug: GuideSlug): GuideCopy {
  return guidesByLocale[locale][slug];
}

export function guideMetadata(locale: Locale, slug: GuideSlug): Metadata {
  const guide = getGuide(locale, slug);
  const path = GUIDE_PATHS[slug][locale];
  return {
    title: { absolute: guide.metaTitle },
    description: guide.description,
    alternates: { canonical: path, languages: guideLanguages(slug) },
    openGraph: {
      type: 'article',
      url: `${SITE_URL}${path}`,
      siteName: 'Movies Wrapped',
      title: guide.metaTitle,
      description: guide.description,
      images: [{ url: OG_LANDING_IMAGE, width: 1200, height: 630, alt: guide.h1 }],
    },
    twitter: {
      card: 'summary_large_image',
      title: guide.metaTitle,
      description: guide.description,
      images: [OG_LANDING_IMAGE],
    },
    robots: { index: true, follow: true },
  };
}

export function guideJsonLd(locale: Locale, slug: GuideSlug) {
  const guide = getGuide(locale, slug);
  const url = `${SITE_URL}${GUIDE_PATHS[slug][locale]}`;
  const graph: Record<string, unknown>[] = [];

  if (slug === 'letterboxd-wrapped-alternatives') {
    graph.push({
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: guide.h1,
      description: guide.description,
      inLanguage: locale,
      isPartOf: { '@id': `${SITE_URL}/#website` },
    });
  }

  graph.push(
    {
      '@type': 'BreadcrumbList',
      '@id': `${url}#breadcrumb`,
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: locale === 'tr' ? 'Ana sayfa' : 'Home',
          item: `${SITE_URL}${LANDING_PATHS[locale]}`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: guide.breadcrumb,
          item: url,
        },
      ],
    },
    {
      '@type': 'Article',
      '@id': `${url}#article`,
      headline: guide.h1,
      description: guide.description,
      inLanguage: locale,
      mainEntityOfPage: url,
      image: `${SITE_URL}${OG_LANDING_IMAGE}`,
      datePublished: GUIDE_PUBLISHED,
      dateModified: GUIDE_UPDATED,
      author: { '@id': `${SITE_URL}/#organization` },
      publisher: { '@id': `${SITE_URL}/#organization` },
      isPartOf: { '@id': `${SITE_URL}/#website` },
    },
    {
      '@type': 'FAQPage',
      '@id': `${url}#faq`,
      url,
      inLanguage: locale,
      mainEntity: guide.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: { '@type': 'Answer', text: faq.answer },
      })),
    },
  );

  if (guide.howTo) {
    graph.push({
      '@type': 'HowTo',
      '@id': `${url}#howto`,
      name: guide.howTo.name,
      inLanguage: locale,
      step: guide.howTo.steps.map((step, index) => ({
        '@type': 'HowToStep',
        position: index + 1,
        name: step.name,
        text: step.text,
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
