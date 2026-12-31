export type ReviewRecord = {
  filmTitle: string
  filmSlug?: string
  rating?: number | null
  text: string
  likes: number
  date?: string
}

export type WordCount = { word: string, count: number }

export type ReviewLike = {
  title?: string | null
  filmTitle?: string | null
  slug?: string | null
  filmSlug?: string | null
  rating?: number | null
  text?: string | null
  likes?: number | null
  date?: string | null
}

/** Map diary / payload review shapes onto the pure review helpers' record shape. */
export function reviewRecords(reviews: readonly ReviewLike[]): ReviewRecord[] {
  return reviews.map((review) => ({
    filmTitle: review.title ?? review.filmTitle ?? '',
    filmSlug: review.slug ?? review.filmSlug ?? undefined,
    rating: review.rating ?? null,
    text: review.text ?? '',
    likes: review.likes ?? 0,
    date: review.date ?? undefined,
  }))
}

const URL_RE = /(?:https?:\/\/|www\.)\S+/giu
const HTML_TAG_RE = /<[^>]+>/g
const WORD_RE = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu
const MIN_WORD_LENGTH = 3

// Turkish stopwords ported from backend/app/services/review_analysis.py.
const TURKISH_STOPWORDS = new Set([
  'acaba', 'altı', 'altında', 'ama', 'ancak', 'anda', 'arada', 'artık',
  'asıl', 'aslında', 'az', 'bana', 'bazen', 'bazı', 'ben', 'bence',
  'beni', 'benim', 'beri', 'beş', 'bile', 'bin', 'bir', 'birçok',
  'biri', 'birinde', 'birisi', 'biz', 'bize', 'bizi', 'bizim', 'boş',
  'bu', 'buna', 'bunda', 'bundan', 'bunlar', 'bunları', 'bunların',
  'bunu', 'bunun', 'da', 'daha', 'dahi', 'de', 'defa', 'değil',
  'diğer', 'diye', 'dolayı', 'dört', 'dörtte', 'ediyor', 'eğer',
  'elbette', 'en', 'etmek', 'etti', 'ettiği', 'eyle', 'falan', 'fazla',
  'filan', 'gene', 'gibi', 'göre', 'güzel', 'hala', 'halde', 'hande',
  'hangi', 'hangisi', 'hani', 'harici', 'hatta', 'hatır', 'hem',
  'henüz', 'hep', 'hepsi', 'her', 'herhangi', 'herkes', 'herkesin',
  'hiç', 'hiçbir', 'hiçbiri', 'için', 'içinde', 'iken', 'iki',
  'ila', 'ile', 'ilgili', 'ilk', 'illa', 'insan', 'ise', 'işte',
  'itibaren', 'itibariyle', 'iyi', 'iyice', 'kadar', 'karşı',
  'kat', 'kendi', 'kendine', 'kendini', 'kendisi', 'kez', 'kim',
  'kimse', 'ki', 'lakin', 'madem', 'mi', 'mı', 'mu', 'mü',
  'nasıl', 'ne', 'neden', 'nedenle', 'nerde', 'nerede', 'nereye',
  'niye', 'niçin', 'o', 'olan', 'olarak', 'oldu', 'olduğu',
  'olduğunu', 'oldukça', 'olmak', 'olması', 'olmayan', 'olmaz',
  'olsa', 'olsun', 'olur', 'oluyor', 'ona', 'onlar', 'onlara',
  'onları', 'onların', 'onu', 'onun', 'orada', 'otuz', 'oysa',
  'pek', 'rağmen', 'sade', 'sadece', 'sanki', 'sana', 'sen',
  'senden', 'seni', 'senin', 'siz', 'sizden', 'sizi', 'sizin',
  'şey', 'şeyden', 'şeye', 'şeyi', 'şeyler', 'şu', 'şuna',
  'şunda', 'şundan', 'şunlar', 'şunu', 'tabi', 'tabii', 'tam',
  'tamam', 'tüm', 'üzere', 'var', 've', 'veya', 'vefat', 'veyahut',
  'ya', 'yani', 'yapacak', 'yapılan', 'yapmak', 'yaptı', 'yaptığı',
  'yaptığını', 'yaptıkları', 'yedi', 'yer', 'yine', 'yok', 'yoksa',
  'yoluyla', 'yüz', 'zaten', 'çok', 'çünkü', 'önce', 'öte',
  'öyle', 'ürzere', 'şöyle', 'şimdi', 'şu',
])

// English stopwords ported from backend/app/services/review_analysis.py.
const ENGLISH_STOPWORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am',
  'an', 'and', 'any', 'are', 'arent', 'as', 'at', 'be', 'because',
  'been', 'before', 'being', 'below', 'between', 'both', 'but',
  'by', 'cant', 'cannot', 'could', 'couldnt', 'did', 'didnt', 'do',
  'does', 'doesnt', 'doing', 'dont', 'down', 'during', 'each',
  'few', 'for', 'from', 'further', 'every', 'had', 'hadnt', 'has', 'hasnt',
  'have', 'havent', 'having', 'he', 'hed', 'hell', 'hes', 'her',
  'here', 'heres', 'hers', 'herself', 'him', 'himself', 'his',
  'how', 'hows', 'i', 'id', 'ill', 'im', 'ive', 'if', 'in',
  'into', 'is', 'isnt', 'it', 'its', 'itself', 'lets', 'me',
  'more', 'most', 'mustnt', 'my', 'myself', 'no', 'nor', 'not',
  'of', 'off', 'on', 'once', 'only', 'or', 'other', 'ought',
  'our', 'ours', 'ourselves', 'out', 'over', 'own', 'same', 'shant',
  'she', 'shed', 'shell', 'shes', 'should', 'shouldnt', 'so',
  'some', 'such', 'than', 'that', 'thats', 'the', 'their',
  'theirs', 'them', 'themselves', 'then', 'there', 'theres',
  'these', 'they', 'theyd', 'theyll', 'theyre', 'theyve',
  'this', 'those', 'through', 'to', 'too', 'under', 'until',
  'up', 'very', 'was', 'wasnt', 'we', 'wed', 'well', 'were',
  'weve', 'werent', 'what', 'whats', 'when', 'whens',
  'where', 'wheres', 'which', 'while', 'who', 'whos', 'whom',
  'why', 'whys', 'with', 'wont', 'would', 'wouldnt', 'you',
  'youd', 'youll', 'youre', 'youve', 'your', 'yours', 'yourself',
  'yourselves',
])

// Movie-review noise words ported from backend review_analysis.STOPWORDS.
const REVIEW_NOISE = new Set([
  'film', 'filmi', 'filme', 'filmde', 'filmin', 'filmler', 'filmleri',
  'filmlerin', 'filmlerde', 'sinema', 'sinemanın', 'sinemayı',
  'izledim', 'izledik', 'izledi', 'izleyin', 'izlerken', 'izleyip',
  'gördüm', 'baktım', 'anlatıyor', 'anlatıyordu', 'yapıyor', 'yapıyordu',
  'söylüyor', 'söylüyordu', 'diyor', 'diyordu',
  'iyi', 'kötü', 'güzel', 'harika', 'fena', 'süper', 'berbat',
  'films', 'movie', 'movies', 'watch', 'watched', 'watching',
  'scene', 'scenes', 'actor', 'actors', 'actress', 'director',
  'really', 'very', 'just', 'even', 'still', 'thing', 'things',
])

const STOPWORDS = new Set([
  ...TURKISH_STOPWORDS,
  ...ENGLISH_STOPWORDS,
  ...REVIEW_NOISE,
])

function readableText(text: string): string {
  return text.replace(URL_RE, ' ').replace(HTML_TAG_RE, ' ').trim()
}

function hasReadableReviewText(review: ReviewRecord): boolean {
  return readableText(review.text ?? '').length > 0
}

function wordCount(review: ReviewRecord): number {
  return readableText(review.text ?? '').match(WORD_RE)?.length ?? 0
}

function textKey(value: unknown): string {
  return String(value ?? '').normalize('NFC')
}

function titleKey(value: unknown): string {
  return textKey(value).trim().toLocaleLowerCase()
}

function compareText(a: unknown, b: unknown): number {
  const left = textKey(a)
  const right = textKey(b)
  return left < right ? -1 : left > right ? 1 : 0
}

function compareReviewsDeterministic(a: ReviewRecord, b: ReviewRecord): number {
  return compareText(titleKey(a.filmTitle), titleKey(b.filmTitle))
    || compareText(a.date, b.date)
    || compareText(a.filmSlug, b.filmSlug)
    || compareText(readableText(a.text ?? ''), readableText(b.text ?? ''))
}

function writtenReviews(reviews: readonly ReviewRecord[]): ReviewRecord[] {
  return reviews.filter(hasReadableReviewText)
}

export function writtenReviewCount(reviews: ReviewRecord[]): number {
  return writtenReviews(reviews).length
}

export function averageWordsPerReview(reviews: ReviewRecord[]): number {
  const written = writtenReviews(reviews)
  if (written.length === 0) return 0
  const total = written.reduce((sum, review) => sum + wordCount(review), 0)
  return Math.round((total / written.length) * 10) / 10
}

export function totalWords(reviews: ReviewRecord[]): number {
  return writtenReviews(reviews).reduce((sum, review) => sum + wordCount(review), 0)
}

export function totalLikes(reviews: ReviewRecord[]): number {
  return reviews.reduce((sum, review) => sum + (review.likes ?? 0), 0)
}

export function longestReview(
  reviews: ReviewRecord[],
): { review: ReviewRecord, words: number } | null {
  const written = writtenReviews(reviews)
  if (written.length === 0) return null
  let best: { review: ReviewRecord, words: number } | null = null
  for (const review of written) {
    const words = wordCount(review)
    if (best === null || words > best.words) {
      best = { review, words }
    } else if (words === best.words) {
      const order = compareReviewsDeterministic(review, best.review)
      if (order < 0) best = { review, words }
    }
  }
  return best
}

export function mostUsedWords(reviews: ReviewRecord[], limit = 12): WordCount[] {
  const counts = new Map<string, number>()
  for (const review of writtenReviews(reviews)) {
    const words = readableText(review.text ?? '').match(WORD_RE) ?? []
    for (const raw of words) {
      const word = raw.toLowerCase()
      if (word.length < MIN_WORD_LENGTH || STOPWORDS.has(word)) continue
      counts.set(word, (counts.get(word) ?? 0) + 1)
    }
  }
  return [...counts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || (a.word < b.word ? -1 : a.word > b.word ? 1 : 0))
    .slice(0, Math.max(0, limit))
}

export function topLikedReviews(reviews: ReviewRecord[], limit = 3): ReviewRecord[] {
  return writtenReviews(reviews)
    .filter((review) => (review.likes ?? 0) > 0)
    .slice()
    .sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0) || compareReviewsDeterministic(a, b))
    .slice(0, Math.max(0, limit))
}
