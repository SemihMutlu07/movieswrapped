const USERNAME = /^[a-z0-9_]{1,30}$/;
const YEAR = 2026;

function unavailable(username, message) {
  return {
    ok: true,
    username,
    year: YEAR,
    source: 'unavailable',
    fetch_ms: 0,
    stats: { entry_count: 0, rewatch_count: null, rewatch_known: false, top_rated: [] },
    entries: [],
    coverage: { source: 'unavailable', partial: false, diary_entries: 0 },
    message,
  };
}

function tag(item, name) {
  const match = item.match(new RegExp(`<letterboxd:${name}[^>]*>([^<]*)</letterboxd:${name}>`));
  return match ? match[1].trim() : '';
}

function parseRss(xml, year) {
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
  const entries = [];
  for (const item of items) {
    const watch = tag(item, 'watchedDate');
    if (!watch.startsWith(String(year))) continue;
    const title = tag(item, 'filmTitle');
    if (!title) continue;
    const ratingText = tag(item, 'memberRating');
    const parsed = ratingText ? Number(ratingText) : null;
    const rating = Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    const link = (item.match(/<link>([^<]*)<\/link>/) || [])[1] || '';
    const slug = (link.match(/\/film\/([^/?#]+)/) || [])[1] || '';
    entries.push({
      title,
      watch_date: watch,
      rating,
      rewatch: tag(item, 'rewatch').toLowerCase() === 'yes',
      film_url: slug ? `https://letterboxd.com/film/${slug}/` : link,
      slug,
    });
  }
  const dates = entries.map((row) => row.watch_date).filter(Boolean).sort();
  const ratings = entries.map((row) => row.rating).filter((value) => typeof value === 'number' && value > 0);
  const months = {};
  for (const date of dates) months[date.slice(0, 7)] = (months[date.slice(0, 7)] || 0) + 1;
  const busiest = Object.entries(months).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return {
    ok: true,
    source: 'rss',
    year,
    fetch_ms: 0,
    stats: {
      entry_count: entries.length,
      rewatch_count: entries.filter((row) => row.rewatch).length,
      rewatch_known: true,
      rated_count: ratings.length,
      average_rating: ratings.length ? Math.round((ratings.reduce((sum, value) => sum + value, 0) / ratings.length) * 100) / 100 : null,
      busiest_month: busiest ? busiest[0] : null,
      first_watch: dates[0] || null,
      last_watch: dates[dates.length - 1] || null,
      top_rated: [],
    },
    entries,
    coverage: {
      source: 'rss',
      partial: items.length >= 50 || entries.length >= 50,
      feed_items: items.length,
      diary_entries: entries.length,
      oldest_watch: dates[0] || null,
      newest_watch: dates[dates.length - 1] || null,
      capped_at: 50,
    },
  };
}

export default async (req) => {
  const url = new URL(req.url);
  const username = (url.searchParams.get('username') || '').trim().replace(/^@/, '').toLowerCase();
  if (!USERNAME.test(username)) {
    return Response.json(unavailable(username, 'Enter a Letterboxd username (letters, numbers, underscores).'));
  }
  const started = Date.now();
  try {
    const response = await fetch(`https://letterboxd.com/${username}/rss/`, {
      headers: { Accept: 'application/rss+xml, application/xml, text/xml' },
      signal: AbortSignal.timeout(12000),
    });
    const text = await response.text();
    if (!response.ok || !text.trim().startsWith('<?xml')) {
      return Response.json(unavailable(
        username,
        `No prepared 2026 diary for @${username}, and Letterboxd did not return a public RSS feed. Upload a Letterboxd ZIP for the full year.`,
      ));
    }
    const payload = parseRss(text, YEAR);
    payload.username = username;
    payload.fetch_ms = Date.now() - started;
    return Response.json(payload, {
      headers: { 'Cache-Control': 'public, max-age=300' },
    });
  } catch {
    return Response.json(unavailable(
      username,
      `No prepared 2026 diary for @${username}, and the public RSS could not be read. Upload a Letterboxd ZIP for the full year.`,
    ));
  }
};

export const config = { path: '/api/year-wrapped' };
