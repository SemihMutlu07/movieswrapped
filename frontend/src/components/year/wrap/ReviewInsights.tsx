import type { DiaryReview } from '@/lib/story-lab/types'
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

export default function ReviewInsights({ reviews }: ReviewInsightsProps) {
  const records = reviewRecords(reviews)
  const written = writtenReviewCount(records)
  if (written === 0) return null

  const avgWords = averageWordsPerReview(records)
  const likes = totalLikes(records)
  const longest = longestReview(records)
  const words = mostUsedWords(records, 10)
  const liked = topLikedReviews(records, 3)

  return (
    <section className="review-insights" aria-label="Review insights">
      <header className="ri-head">
        <p className="ri-kicker">YAZILAN İNCELEME</p>
        <p className="ri-count">{written}</p>
        <div className="ri-metrics">
          <div className="ri-metric">
            <span className="ri-metric-value">{avgWords.toFixed(1)}</span>
            <span className="ri-metric-label">kelime / inceleme</span>
          </div>
          <div className="ri-metric">
            <span className="ri-metric-value">{likes}</span>
            <span className="ri-metric-label">toplam beğeni</span>
          </div>
        </div>
      </header>

      {longest ? (
        <article className="ri-longest">
          <div className="ri-longest-top">
            <span className="ri-tag">EN UZUN İNCELEME</span>
            <span className="ri-longest-words">{longest.words} kelime</span>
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
          <p className="ri-block-title">EN ÇOK KULLANILAN KELİMELER</p>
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
          <p className="ri-block-title">EN ÇOK BEĞENİLENLER</p>
          <ol className="ri-liked">
            {liked.map((review, index) => (
              <LikedRow key={`${review.filmSlug ?? review.filmTitle}-${index}`} review={review} rank={index + 1} />
            ))}
          </ol>
        </div>
      ) : null}
    </section>
  )
}

function LikedRow({ review, rank }: { review: ReviewRecord, rank: number }) {
  return (
    <li className="ri-liked-row">
      <span className="ri-rank">{rank}</span>
      <div className="ri-liked-body">
        <div className="ri-liked-head">
          <span className="ri-liked-film">{review.filmTitle}</span>
          <span className="ri-liked-count">{review.likes ?? 0} beğeni</span>
        </div>
        <p className="ri-excerpt ri-excerpt-small">{excerpt(review.text ?? '', 130)}</p>
      </div>
    </li>
  )
}
