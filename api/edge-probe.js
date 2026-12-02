const USERS = ['semihmutsuz', 'kurstboy', 'jay', 'a24', 'eliset'];

function allowed(username) {
  return /^[a-z0-9_]{1,30}$/.test(username);
}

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
    access_control_allow_origin: response.headers.get('access-control-allow-origin'),
    bytes: text.length,
    title: title.slice(0, 80),
    rss: text.trimStart().startsWith('<?xml'),
    diary_rows: (text.match(/diary-entry-row/g) || []).length,
  };
}

export const config = { runtime: 'edge' };

export default async function handler(request) {
  const requested = new URL(request.url).searchParams.get('username');
  const targets = requested && allowed(requested) ? [requested] : USERS;
  const checks = [];
  for (const user of targets) {
    checks.push(await check(`https://letterboxd.com/${user}/rss/`));
    checks.push(await check(`https://letterboxd.com/${user}/diary/films/for/2026/`));
  }
  return Response.json({
    runtime: 'edge',
    checked_at: new Date().toISOString(),
    checks,
  });
}
