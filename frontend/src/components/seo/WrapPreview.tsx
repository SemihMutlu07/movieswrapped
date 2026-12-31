import type { LandingLocale } from '@/lib/landings';

/**
 * Real wrap screens from @semihmutsuz, captured from the 2026 wrap preview.
 * Only this diary is shown on the public welcome pages.
 */
const EN_SHOTS = [
  { src: '/join-wrap/cover.webp', key: 'cover' },
  { src: '/join-wrap/five-stars.webp', key: 'fiveStars' },
  { src: '/join-wrap/movie-type.webp', key: 'movieType' },
] as const;

const TR_SHOTS = [
  { src: '/join-wrap/tr/cover.webp', key: 'cover' },
  { src: '/join-wrap/tr/five-stars.webp', key: 'fiveStars' },
  { src: '/join-wrap/tr/movie-type.webp', key: 'movieType' },
] as const;

const COPY: Record<LandingLocale, {
  title: string;
  note: string;
  cover: string;
  fiveStars: string;
  movieType: string;
}> = {
  en: {
    title: 'What you get',
    note: 'From @semihmutsuz’s 2026 diary so far. Yours is made from your own diary, with a card to share.',
    cover: '@semihmutsuz 2026 wrap cover with a wall of film posters',
    fiveStars: '27 films got your 5 stars, with twelve posters from @semihmutsuz',
    movieType: '@semihmutsuz’s movie type: All-day pass, with four posters',
  },
  tr: {
    title: 'Özetinde neler var',
    note: '@semihmutsuz’un şimdiye kadarki 2026 günlüğünden. Seninki kendi günlüğünden hazırlanır, paylaşmalık kartı da olur.',
    cover: '@semihmutsuz 2026 özet kapağı, film posterleriyle',
    fiveStars: '27 filme 5 yıldız, @semihmutsuz posterleriyle',
    movieType: '@semihmutsuz film tipi: Tam gün bilet, dört posterle',
  },
  'zh-TW': {
    title: '你會看到什麼',
    note: '來自 @semihmutsuz 目前為止的 2026 日記。你的回顧會用你自己的日記製作，還有一張可以分享的卡片。',
    cover: '@semihmutsuz 的 2026 回顧封面，上面有電影海報',
    fiveStars: '27 部電影得到五星，來自 @semihmutsuz 的海報',
    movieType: '@semihmutsuz 的電影類型：All-day pass，附四張海報',
  },
  es: {
    title: 'Qué incluye',
    note: 'Del diario de 2026 de @semihmutsuz hasta ahora. El tuyo sale de tu propio diario, con una tarjeta para compartir.',
    cover: 'Portada del resumen 2026 de @semihmutsuz, con carteles de películas',
    fiveStars: '27 películas con 5 estrellas, con carteles de @semihmutsuz',
    movieType: 'Tipo de cine de @semihmutsuz: All-day pass, con cuatro carteles',
  },
  id: {
    title: 'Isi ringkasanmu',
    note: 'Dari diary 2026 @semihmutsuz sejauh ini. Punyamu dibuat dari diary-mu sendiri, lengkap dengan kartu untuk dibagikan.',
    cover: 'Sampul ringkasan 2026 @semihmutsuz, dengan poster film',
    fiveStars: '27 film dapat 5 bintang, dengan poster dari @semihmutsuz',
    movieType: 'Tipe film @semihmutsuz: All-day pass, dengan empat poster',
  },
  'pt-BR': {
    title: 'O que vem na retrospectiva',
    note: 'Do diário de 2026 de @semihmutsuz até agora. A sua sai do seu próprio diário, com um card para compartilhar.',
    cover: 'Capa da retrospectiva 2026 de @semihmutsuz, com pôsteres de filmes',
    fiveStars: '27 filmes com 5 estrelas, com pôsteres de @semihmutsuz',
    movieType: 'Tipo de filme de @semihmutsuz: All-day pass, com quatro pôsteres',
  },
};

export default function WrapPreview({ locale }: { locale: LandingLocale }) {
  const copy = COPY[locale];
  const shots = locale === 'tr' ? TR_SHOTS : EN_SHOTS;
  return (
    <section aria-labelledby="wrap-preview" className="mx-auto mb-14 w-full max-w-[1080px]">
      <h2 id="wrap-preview" className="mwj-display mwj-h2">{copy.title}</h2>
      <ul className="mwj-shots">
        {shots.map((shot) => (
          <li key={shot.src}>
            <img
              src={shot.src}
              alt={copy[shot.key]}
              width={780}
              height={1688}
              loading="eager"
              decoding="async"
            />
          </li>
        ))}
      </ul>
      <p className="mt-4 max-w-[46em] text-[15px] leading-relaxed text-[#cfc8da]">{copy.note}</p>
    </section>
  );
}
