const REGIONS = {
  cdg: 'cdg1',
  hnd: 'hnd1',
  syd: 'syd1',
  iad: 'iad1',
};

async function check(url) {
  const started = Date.now();
  const response = await fetch(url, {
    headers: {
      Accept: 'application/rss+xml, application/xml, text/html;q=0.9, */*;q=0.8',
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15',
    },
  });
  const text = await response.text();
  const title = (text.match(/<title>([^<]*)<\/title>/i) || [])[1] || '';
  return {
    url,
    status: response.status,
    ms: Date.now() - started,
    content_type: response.headers.get('content-type'),
    cf_mitigated: response.headers.get('cf-mitigated'),
    cf_ray: response.headers.get('cf-ray'),
    bytes: text.length,
    title: title.slice(0, 80),
    rss: text.trimStart().startsWith('<?xml'),
    diary_rows: (text.match(/diary-entry-row/g) || []).length,
  };
}

async function run(region) {
  const user = 'semihmutsuz';
  const checks = [
    await check(`https://letterboxd.com/${user}/rss/`),
    await check(`https://letterboxd.com/${user}/diary/films/for/2026/`),
  ];
  return Response.json({ runtime: 'nodejs', region, checked_at: new Date().toISOString(), checks });
}

export const config = { regions: ['cdg1'] };
export default function handler() {
  return run('cdg1');
}
