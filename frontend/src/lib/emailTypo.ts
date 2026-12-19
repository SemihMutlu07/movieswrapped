/**
 * Spot a likely typo in the email domain ("gmial.com", "gmail.con", "hotmail")
 * and suggest the fix. Only a suggestion: the visitor can ignore it and join
 * with what they typed. Hard bounces on the waitlist were mostly typos.
 */

// Domains our signups actually use (waitlist is mostly TW, ES, ID, IN, TR, BR).
const KNOWN_DOMAINS = [
  'gmail.com',
  'googlemail.com',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'msn.com',
  'yahoo.com',
  'yahoo.com.tw',
  'yahoo.es',
  'yahoo.co.id',
  'yahoo.com.br',
  'icloud.com',
  'me.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'yandex.com',
  'hotmail.es',
  'hotmail.com.tr',
  'outlook.es',
  'qq.com',
  '163.com',
  '126.com',
  'naver.com',
];

const TLD_FIXES: Record<string, string> = {
  con: 'com',
  cmo: 'com',
  ocm: 'com',
  cm: 'com',
  om: 'com',
  comm: 'com',
  coom: 'com',
  vom: 'com',
  xom: 'com',
};

/** Edit distance where swapping two neighbouring letters ("gmial") counts as one edit. */
function distance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

function fixDomain(domain: string): string | null {
  if (KNOWN_DOMAINS.includes(domain)) return null;

  // "gmail" or "hotmail" with no ending at all.
  if (!domain.includes('.')) {
    const withCom = `${domain}.com`;
    if (KNOWN_DOMAINS.includes(withCom)) return withCom;
  }

  // "gmail.con", "outlook.cmo"
  const dot = domain.lastIndexOf('.');
  if (dot > 0) {
    const tld = TLD_FIXES[domain.slice(dot + 1)];
    if (tld) {
      const fixed = `${domain.slice(0, dot)}.${tld}`;
      if (KNOWN_DOMAINS.includes(fixed)) return fixed;
      const again = fixDomain(fixed);
      return again ?? null;
    }
  }

  // "gmial.com", "hotmial.com", "gmail.co"
  let best: string | null = null;
  let bestDistance = Infinity;
  for (const known of KNOWN_DOMAINS) {
    const d = distance(domain, known);
    if (d < bestDistance) {
      best = known;
      bestDistance = d;
    }
  }
  // One edit away. Two only for a long, single-dot domain ("gmaill.coom" stays one fix at a time),
  // so a real regional domain like yahoo.co.jp is never "corrected" to yahoo.co.id.
  const dots = domain.split('.').length - 1;
  const limit = domain.length >= 9 && dots === 1 ? 2 : 1;
  return best && bestDistance <= limit ? best : null;
}

/** The corrected address, or null when the domain looks fine or unknown. */
export function suggestEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  const at = email.lastIndexOf('@');
  if (at <= 0 || at === email.length - 1) return null;
  const domain = email.slice(at + 1);
  const fixed = fixDomain(domain);
  return fixed ? `${raw.trim().slice(0, at)}@${fixed}` : null;
}
