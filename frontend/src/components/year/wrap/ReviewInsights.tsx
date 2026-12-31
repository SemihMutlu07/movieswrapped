import type { DiaryReview } from '@/lib/story-lab/types'
import type { WrapLocale } from '@/lib/wrap/locale'
import {
  averageWordsPerReview,
  longestReview,
  mostUsedWords,
  reviewRecords,
  topLikedReviews,
  totalLikes,
  writtenReviewCount,
  type ReviewRecord,
} from '@/lib/wrap/reviewStats'

import './review-insights.css'

export type InsightReview = DiaryReview & {
  likes?: number
  slug?: string
  rating?: number | null
}

export type ReviewInsightsProps = {
  reviews: InsightReview[]
  locale?: WrapLocale
}

const LABELS: Record<WrapLocale, {
  aria: string
  written: string
  perReview: string
  totalLikes: string
  longest: string
  words: (count: number) => string
  mostUsed: string
  mostLiked: string
  likes: (count: number) => string
}> = {
  en: { aria: 'Review insights', written: 'Reviews written', perReview: 'words / review', totalLikes: 'total likes', longest: 'Longest review', words: (n) => `${n} words`, mostUsed: 'Most used words', mostLiked: 'Most liked', likes: (n) => `${n} likes` },
  tr: { aria: 'İnceleme özeti', written: 'Yazılan inceleme', perReview: 'kelime / inceleme', totalLikes: 'toplam beğeni', longest: 'En uzun inceleme', words: (n) => `${n} kelime`, mostUsed: 'En çok kullanılan kelimeler', mostLiked: 'En çok beğenilenler', likes: (n) => `${n} beğeni` },
  es: { aria: 'Resumen de reseñas', written: 'Reseñas escritas', perReview: 'palabras / reseña', totalLikes: 'me gusta totales', longest: 'Reseña más larga', words: (n) => `${n} palabras`, mostUsed: 'Palabras más usadas', mostLiked: 'Más queridas', likes: (n) => `${n} me gusta` },
  pt: { aria: 'Resumo de resenhas', written: 'Resenhas escritas', perReview: 'palavras / resenha', totalLikes: 'curtidas totais', longest: 'Resenha mais longa', words: (n) => `${n} palavras`, mostUsed: 'Palavras mais usadas', mostLiked: 'Mais curtidas', likes: (n) => `${n} curtidas` },
  id: { aria: 'Ringkasan ulasan', written: 'Ulasan ditulis', perReview: 'kata / ulasan', totalLikes: 'total suka', longest: 'Ulasan terpanjang', words: (n) => `${n} kata`, mostUsed: 'Kata terbanyak', mostLiked: 'Paling disukai', likes: (n) => `${n} suka` },
  fr: { aria: 'Résumé des critiques', written: 'Critiques écrites', perReview: 'mots / critique', totalLikes: 'j’aime au total', longest: 'Critique la plus longue', words: (n) => `${n} mots`, mostUsed: 'Mots les plus utilisés', mostLiked: 'Les plus aimées', likes: (n) => `${n} j’aime` },
  zh: { aria: '評論摘要', written: '寫的評論', perReview: '字 / 評論', totalLikes: '總讚數', longest: '最長評論', words: (n) => `${n} 字`, mostUsed: '最常用詞', mostLiked: '最多讚', likes: (n) => `${n} 個讚` },
}

function excerpt(text: string, limit = 220): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= limit) return clean
  return `${clean.slice(0, limit - 1).trimEnd()}…`
}

function ratingLabel(rating?: number | null): string | null {
  if (typeof rating !== 'number' || rating <= 0) return null
  return `${rating.toFixed(1).replace(/\.0$/, '')}★`
}

export default function ReviewInsights({ reviews, locale = 'en' }: ReviewInsightsProps) {
  const records = reviewRecords(reviews)
  const written = writtenReviewCount(records)
  if (written === 0) return null
  const text = LABELS[locale] ?? LABELS.en

  const avgWords = averageWordsPerReview(records)
  const likes = totalLikes(records)
  const longest = longestReview(records)
  const words = mostUsedWords(records, 10)
  const liked = topLikedReviews(records, 3)

  return (
    <section className="review-insights" aria-label={text.aria}>
      <header className="ri-head">
        <p className="ri-kicker">{text.written}</p>
        <p className="ri-count">{written}</p>
        <div className="ri-metrics">
          <div className="ri-metric">
            <span className="ri-metric-value">{avgWords.toFixed(1)}</span>
            <span className="ri-metric-label">{text.perReview}</span>
          </div>
          <div className="ri-metric">
            <span className="ri-metric-value">{likes}</span>
            <span className="ri-metric-label">{text.totalLikes}</span>
          </div>
        </div>
      </header>

      {longest ? (
        <article className="ri-longest">
          <div className="ri-longest-top">
            <span className="ri-tag">{text.longest}</span>
            <span className="ri-longest-words">{text.words(longest.words)}</span>
          </div>
          <h3 className="ri-film">{longest.review.filmTitle}</h3>
          {ratingLabel(longest.review.rating) ? (
            <span className="ri-rating">{ratingLabel(longest.review.rating)}</span>
          ) : null}
          <p className="ri-excerpt">{excerpt(longest.review.text ?? '')}</p>
        </article>
      ) : null}

      {words.length > 0 ? (
        <div className="ri-block">
          <p className="ri-block-title">{text.mostUsed}</p>
          <div className="ri-chips">
            {words.map((word) => (
              <span key={word.word} className="ri-chip">
                {word.word} <b>{word.count}</b>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {liked.length > 0 ? (
        <div className="ri-block">
          <p className="ri-block-title">{text.mostLiked}</p>
          <ol className="ri-liked">
            {liked.map((review, index) => (
              <LikedRow key={`${review.filmSlug ?? review.filmTitle}-${index}`} review={review} rank={index + 1} likesLabel={text.likes(review.likes ?? 0)} />
            ))}
          </ol>
        </div>
      ) : null}
    </section>
  )
}

function LikedRow({ review, rank, likesLabel }: { review: ReviewRecord, rank: number, likesLabel: string }) {
  return (
    <li className="ri-liked-row">
      <span className="ri-rank">{rank}</span>
      <div className="ri-liked-body">
        <div className="ri-liked-head">
          <span className="ri-liked-film">{review.filmTitle}</span>
          <span className="ri-liked-count">{likesLabel}</span>
        </div>
        <p className="ri-excerpt ri-excerpt-small">{excerpt(review.text ?? '', 130)}</p>
      </div>
    </li>
  )
}
