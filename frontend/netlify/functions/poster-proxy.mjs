const HOSTS = new Set(['a.ltrbxd.com', 'image.tmdb.org'])

function allowed(src) {
  let url
  try {
    url = new URL(src)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || !HOSTS.has(url.hostname)) return null
  if (url.hostname === 'a.ltrbxd.com' && !url.pathname.startsWith('/resized/')) return null
  if (url.hostname === 'image.tmdb.org' && !url.pathname.startsWith('/t/p/')) return null
  return url.toString()
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'cache-control': 'public, max-age=86400',
}

// A poster never changes under its URL, so the CDN keeps it: a popular film is fetched once, not once per visitor.
const KEEP = {
  'netlify-cdn-cache-control': 'public, durable, max-age=31536000',
  'netlify-vary': 'query=src',
}

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  const src = allowed(new URL(req.url).searchParams.get('src') || '')
  if (!src) return new Response('Invalid poster URL', { status: 400, headers: CORS })
  const upstream = await fetch(src)
  if (!upstream.ok) return new Response('Image not found', { status: 404, headers: CORS })
  const type = upstream.headers.get('content-type') || ''
  if (!type.startsWith('image/')) return new Response('Not an image', { status: 502, headers: CORS })
  const bytes = await upstream.arrayBuffer()
  if (bytes.byteLength > 8 * 1024 * 1024) return new Response('Image is too large', { status: 413, headers: CORS })
  return new Response(bytes, { status: 200, headers: { ...CORS, ...KEEP, 'content-type': type } })
}

export const config = { path: '/api/poster-proxy' }
