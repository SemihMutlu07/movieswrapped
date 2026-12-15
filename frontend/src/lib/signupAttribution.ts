/**
 * Signup attribution for the waitlist form.
 *
 * `source` is the first usable signal: the `from` campaign token, then
 * `utm_source`, then a known referrer host, then `direct`. The referrer we
 * keep is the host only (no path, query, or IP).
 *
 * The same rules live in `backend/app/services/signup_attribution.py`.
 */

const TOKEN = /^[a-z0-9_-]{1,40}$/;
const LANG = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8}){0,3}$/;
const PATH = /^\/(?:[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*)?$/;
const HOST = /^[a-z0-9.-]+$/;
const SKIP_COUNTRIES = new Set(['XX', 'T1', 'A1']);

export const HEARD_FROM_VALUES = [
  'google',
  'chatgpt',
  'x',
  'instagram',
  'tiktok',
  'letterboxd',
  'friend',
  'other',
] as const;

export type HeardFrom = (typeof HEARD_FROM_VALUES)[number];

const HOST_SUFFIXES: ReadonlyArray<readonly [string, string]> = [
  ['bing.com', 'bing'],
  ['duckduckgo.com', 'duckduckgo'],
  ['yahoo.com', 'yahoo'],
  ['yahoo.co.jp', 'yahoo'],
  ['chatgpt.com', 'chatgpt'],
  ['chat.openai.com', 'chatgpt'],
  ['perplexity.ai', 'perplexity'],
  ['claude.ai', 'claude'],
  ['x.com', 'x'],
  ['twitter.com', 'x'],
  ['t.co', 'x'],
  ['instagram.com', 'instagram'],
  ['tiktok.com', 'tiktok'],
  ['letterboxd.com', 'letterboxd'],
  ['facebook.com', 'facebook'],
  ['fb.com', 'facebook'],
  ['reddit.com', 'reddit'],
  ['youtube.com', 'youtube'],
  ['youtu.be', 'youtube'],
  ['linkedin.com', 'linkedin'],
  ['whatsapp.com', 'whatsapp'],
  ['wa.me', 'whatsapp'],
];

export type SignupAttribution = {
  /** The `from` query token, sent as the API's legacy `source` field. */
  campaign: string | null;
  /** What we store and send to PostHog. */
  source: string;
  referrer: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  landing_path: string | null;
  browser_language: string | null;
  country: string | null;
};

export type AttributionInput = {
  search: string;
  referrer: string;
  language: string;
  cookie: string;
  pathname: string;
};

function cleanToken(value: string | null | undefined): string | null {
  const token = (value || '').trim().toLowerCase();
  return TOKEN.test(token) ? token : null;
}

export function cleanLanguage(value: string | null | undefined): string | null {
  const raw = (value || '').trim().replace(/_/g, '-');
  if (!raw || raw.length > 35) return null;
  const parts = raw.split('-');
  const primary = parts[0] || '';
  if (!/^[A-Za-z]{2,3}$/.test(primary)) return null;
  const rest: string[] = [];
  for (const part of parts.slice(1)) {
    if (!/^[A-Za-z0-9]{2,8}$/.test(part)) return null;
    rest.push(part.length === 2 ? part.toUpperCase() : part.toLowerCase());
  }
  const cleaned = [primary.toLowerCase(), ...rest].join('-');
  return LANG.test(cleaned) ? cleaned : null;
}

export function cleanCountry(value: string | null | undefined): string | null {
  const code = (value || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || SKIP_COUNTRIES.has(code)) return null;
  return code;
}

function cleanPath(value: string | null | undefined): string | null {
  const path = (value || '').trim();
  if (!path || path.length > 80 || !PATH.test(path)) return null;
  return path;
}

function cleanDetail(value: string): string | null {
  const text = Array.from(value.slice(0, 500))
    .filter((ch) => {
      const code = ch.codePointAt(0) ?? 0;
      return code >= 32 && code !== 127;
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  return text.slice(0, 80) || null;
}

function matches(host: string, root: string): boolean {
  return host === root || host.endsWith(`.${root}`);
}

function isOwnHost(host: string): boolean {
  if (host === 'localhost' || host === '127.0.0.1') return true;
  if (host === 'movieswrapped.com' || host.endsWith('.movieswrapped.com')) return true;
  return host === 'netlify.app' || host.endsWith('.netlify.app');
}

export function referrerBucket(host: string): string | null {
  if (matches(host, 'gemini.google.com')) return 'gemini';
  if (matches(host, 'copilot.microsoft.com')) return 'copilot';
  if (host.split('.').includes('google')) return 'google';
  for (const [root, name] of HOST_SUFFIXES) {
    if (matches(host, root)) return name;
  }
  return null;
}

export function referrerHost(value: string | null | undefined): string | null {
  const raw = (value || '').trim();
  if (!raw || raw.length > 2000 || /^(javascript|data):/i.test(raw)) return null;
  let url: URL;
  try {
    url = new URL(raw.includes('://') ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  let host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (host.startsWith('www.')) host = host.slice(4);
  if (!host || host.length > 253 || host.includes('..') || !HOST.test(host)) return null;
  if (isOwnHost(host)) return null;
  return host;
}

export function meaningfulSource(campaign: string | null, utmSource: string | null, host: string | null): string {
  if (campaign) return campaign;
  if (utmSource) return utmSource;
  if (host) return referrerBucket(host) || 'direct';
  return 'direct';
}

export function countryFromCookie(cookie: string): string | null {
  const match = /(?:^|;\s*)mw_country=([A-Za-z]{2})(?:\s*;|$)/.exec(cookie);
  return cleanCountry(match?.[1]);
}

export function readAttribution(input: AttributionInput): SignupAttribution {
  const params = new URLSearchParams(input.search.startsWith('?') ? input.search.slice(1) : input.search);
  const campaign = cleanToken(params.get('from'));
  const utmSource = cleanToken(params.get('utm_source'));
  const host = referrerHost(input.referrer);
  return {
    campaign,
    source: meaningfulSource(campaign, utmSource, host),
    referrer: host,
    utm_source: utmSource,
    utm_medium: cleanToken(params.get('utm_medium')),
    utm_campaign: cleanToken(params.get('utm_campaign')),
    landing_path: cleanPath(input.pathname),
    browser_language: cleanLanguage(input.language),
    country: countryFromCookie(input.cookie),
  };
}

export function heardFromValue(value: string): HeardFrom | null {
  return (HEARD_FROM_VALUES as readonly string[]).includes(value) ? (value as HeardFrom) : null;
}

/** Properties for waitlist_viewed / waitlist_joined. Free text stays off the event. */
export function attributionEventProps(
  attr: SignupAttribution,
  heardFrom?: string | null,
): Record<string, string> {
  const props: Record<string, string> = { source: attr.source };
  const add = (key: string, value: string | null | undefined) => {
    if (value) props[key] = value;
  };
  add('referrer', attr.referrer);
  add('utm_source', attr.utm_source);
  add('utm_medium', attr.utm_medium);
  add('utm_campaign', attr.utm_campaign);
  add('landing_path', attr.landing_path);
  add('browser_language', attr.browser_language);
  add('country', attr.country);
  add('heard_from', heardFromValue(heardFrom || '') || null);
  return props;
}

export function waitlistJoinFields(attr: SignupAttribution, heardFrom: string, heardDetail: string) {
  const heard = heardFromValue(heardFrom);
  return {
    source: attr.campaign,
    referrer: attr.referrer,
    utm_source: attr.utm_source,
    utm_medium: attr.utm_medium,
    utm_campaign: attr.utm_campaign,
    landing_path: attr.landing_path,
    browser_language: attr.browser_language,
    country: attr.country,
    heard_from: heard,
    heard_from_detail: heard === 'other' ? cleanDetail(heardDetail) : null,
  };
}
