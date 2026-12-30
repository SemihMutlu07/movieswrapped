/** Same instant as DROP_AT in DropCountdown: midnight Istanbul on 1 Jan 2027. */
export const YEAR_HTML_DROP_AT = Date.parse('2027-01-01T00:00:00+03:00');

const PRODUCTION_YEAR_HOSTS = new Set([
  'movieswrapped.com',
  'www.movieswrapped.com',
  'movieswrapped.netlify.app',
]);

export function isProductionYearHost(hostname: string): boolean {
  return PRODUCTION_YEAR_HOSTS.has(hostname.trim().toLowerCase());
}

export function isYearHtmlPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '') || '/';
  return path === '/year.html';
}

/** Production /year.html stays closed until the drop. Pretty /year is left to #235. */
export function shouldRedirectYearHtml(input: {
  hostname: string;
  pathname: string;
  now: number;
}): boolean {
  if (input.now >= YEAR_HTML_DROP_AT) return false;
  if (!isProductionYearHost(input.hostname)) return false;
  return isYearHtmlPath(input.pathname);
}

export function yearHtmlJoinPath(search: string): string {
  if (!search || search === '?') return '/join';
  return search.startsWith('?') ? `/join${search}` : `/join?${search}`;
}

/** Runs before the wrap bundle so a typed production /year.html never paints the wrap. */
export const YEAR_HTML_DROP_GATE_SCRIPT = `(function(){try{var h=(location.hostname||'').toLowerCase();if(h!=='movieswrapped.com'&&h!=='www.movieswrapped.com'&&h!=='movieswrapped.netlify.app')return;var p=(location.pathname||'').replace(/\\/+$/,'')||'/';if(p!=='/year.html')return;if(Date.now()>=${YEAR_HTML_DROP_AT})return;location.replace('/join'+location.search);}catch(e){}})();`;
