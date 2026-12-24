import type { LandingLocale } from '@/lib/landings';

/**
 * What the wrap contains, shown with one real public diary (Semih's, already
 * the example on /upload). Counted from the stored 2026 diary on Dec 24.
 */
const COPY: Record<LandingLocale, { title: string; films: string; busiest: string; days: string; top: string; month: string; note: string }> = {
  en: { title: 'What you get', films: 'films logged in 2026', busiest: 'busiest month', days: 'days with a film', top: 'one of the five-star films', month: 'August', note: 'From @semihmutsuz’s 2026 diary so far. Yours is made from your own diary, with a card to share.' },
  tr: { title: 'Özetinde neler var', films: "2026'da loglanan film", busiest: 'en yoğun ay', days: 'gün film izledi', top: 'beş yıldız verdiklerinden biri', month: 'Ağustos', note: '@semihmutsuz’un şimdiye kadarki 2026 günlüğünden. Seninki kendi günlüğünden hazırlanır, paylaşmalık kartı da olur.' },
  'zh-TW': { title: '你會看到什麼', films: '部電影，記錄於 2026 年', busiest: '最忙的月份', days: '天看了電影', top: '五星電影之一', month: '8月', note: '來自 @semihmutsuz 目前為止的 2026 日記。你的回顧會用你自己的日記製作，還有一張可以分享的卡片。' },
  es: { title: 'Qué incluye', films: 'películas registradas en 2026', busiest: 'el mes con más películas', days: 'días con una película', top: 'una de sus películas de cinco estrellas', month: 'Agosto', note: 'Del diario de 2026 de @semihmutsuz hasta ahora. El tuyo sale de tu propio diario, con una tarjeta para compartir.' },
  id: { title: 'Isi ringkasanmu', films: 'film dicatat di 2026', busiest: 'bulan tersibuk', days: 'hari menonton film', top: 'salah satu film bintang lima', month: 'Agustus', note: 'Dari diary 2026 @semihmutsuz sejauh ini. Punyamu dibuat dari diary-mu sendiri, lengkap dengan kartu untuk dibagikan.' },
  'pt-BR': { title: 'O que vem na retrospectiva', films: 'filmes registrados em 2026', busiest: 'mês com mais filmes', days: 'dias com um filme', top: 'um dos filmes cinco estrelas', month: 'Agosto', note: 'Do diário de 2026 de @semihmutsuz até agora. A sua sai do seu próprio diário, com um card para compartilhar.' },
};

export default function WrapPreview({ locale }: { locale: LandingLocale }) {
  const copy = COPY[locale];
  const tiles = [
    { value: '166', label: copy.films },
    { value: copy.month, label: copy.busiest },
    { value: '129', label: copy.days },
    { value: 'Another Round', label: copy.top, lang: 'en' },
  ];
  return (
    <section aria-labelledby="wrap-preview" className="mx-auto mb-14 w-full max-w-[1080px]">
      <h2 id="wrap-preview" className="mwj-display mwj-h2">{copy.title}</h2>
      <ul className="mwj-tiles">
        {tiles.map((tile, index) => (
          <li key={tile.label}>
            <i aria-hidden="true" className={index % 3 === 0 ? 'mwj-sunset' : 'mwj-neon'} />
            <strong lang={tile.lang} className="mwj-display mwj-lime">{tile.value}</strong>
            <span>{tile.label}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 max-w-[46em] text-[15px] leading-relaxed text-[#cfc8da]">{copy.note}</p>
    </section>
  );
}
