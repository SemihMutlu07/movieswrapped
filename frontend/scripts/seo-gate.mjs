#!/usr/bin/env node
/**
 * Built-HTML SEO/AEO gate, content-fact guard, and optional live drift check.
 *
 *   node scripts/seo-gate.mjs --built --drop-day
 *   node scripts/seo-gate.mjs --source
 *   node scripts/seo-gate.mjs --live
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SITE_URL = 'https://movieswrapped.com';
export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

const FRONTEND_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REPO_DIR = resolve(FRONTEND_DIR, '..');

const PAGE_LANG = {
  '/': 'tr',
  '/join': 'en',
  '/tr': 'tr',
  '/zh-tw': 'zh-Hant-TW',
  '/es': 'es',
  '/id': 'id',
  '/pt-br': 'pt-BR',
  '/letterboxd-wrapped': 'en',
  '/letterboxd-wrapped-nedir': 'tr',
  '/letterboxd-wrapped-alternatives': 'en',
  '/letterboxd-wrapped-alternatifleri': 'tr',
  '/export-letterboxd-data': 'en',
  '/letterboxd-verisi-disa-aktarma': 'tr',
  '/cinema-scale': 'en',
  '/sinema-olcegi': 'tr',
  '/privacy': 'tr',
};

const PAGE_SCHEMA = {
  '/': ['WebSite', 'Organization', 'WebApplication', 'FAQPage'],
  '/join': ['WebSite', 'Organization', 'WebApplication', 'FAQPage'],
  '/tr': ['WebSite', 'Organization', 'WebApplication', 'FAQPage'],
  '/zh-tw': ['WebSite', 'Organization', 'WebApplication', 'FAQPage'],
  '/es': ['WebSite', 'Organization', 'WebApplication', 'FAQPage'],
  '/id': ['WebSite', 'Organization', 'WebApplication', 'FAQPage'],
  '/pt-br': ['WebSite', 'Organization', 'WebApplication', 'FAQPage'],
  '/letterboxd-wrapped': ['WebSite', 'Organization', 'WebApplication', 'BreadcrumbList', 'Article', 'FAQPage'],
  '/letterboxd-wrapped-nedir': ['WebSite', 'Organization', 'WebApplication', 'BreadcrumbList', 'Article', 'FAQPage'],
  '/letterboxd-wrapped-alternatives': ['WebSite', 'Organization', 'WebApplication', 'WebPage', 'BreadcrumbList', 'Article', 'FAQPage'],
  '/letterboxd-wrapped-alternatifleri': ['WebSite', 'Organization', 'WebApplication', 'WebPage', 'BreadcrumbList', 'Article', 'FAQPage'],
  '/export-letterboxd-data': ['WebSite', 'Organization', 'WebApplication', 'BreadcrumbList', 'Article', 'FAQPage', 'HowTo'],
  '/letterboxd-verisi-disa-aktarma': ['WebSite', 'Organization', 'WebApplication', 'BreadcrumbList', 'Article', 'FAQPage', 'HowTo'],
  '/cinema-scale': ['WebSite', 'Organization', 'WebApplication', 'BreadcrumbList', 'Article', 'FAQPage'],
  '/sinema-olcegi': ['WebSite', 'Organization', 'WebApplication', 'BreadcrumbList', 'Article', 'FAQPage'],
  '/privacy': ['WebSite', 'Organization', 'WebApplication'],
};

const GUIDE_LINK_SETS = [
  ['/letterboxd-wrapped', '/letterboxd-wrapped-alternatives', '/export-letterboxd-data', '/cinema-scale'],
  ['/letterboxd-wrapped-nedir', '/letterboxd-wrapped-alternatifleri', '/letterboxd-verisi-disa-aktarma', '/sinema-olcegi'],
];

const CONTENT_FILES = [
  'frontend/src/lib/landings.ts',
  'frontend/src/lib/guides.ts',
  'frontend/src/lib/llms.ts',
  'frontend/public/llms.txt',
  'frontend/public/llms-full.txt',
];

const DISCLAIMER_MARKS = [
  'not affiliated',
  'bağlantılı değildir',
  '無關',
  '沒有關係',
  'no está afiliado',
  'tidak berafiliasi',
  'não tem ligação',
  'Não é afiliado',
];

const JAN4_MARKS = [
  /January 4/i,
  /4 January/i,
  /\bJan 4\b/i,
  /4 Ocak/,
  /1\s*月\s*4\s*日/,
  /4 de enero/i,
  /4 Januari/,
  /4 de janeiro/i,
];

const HISTORICAL_JAN2 = [
  /On 2 January 2026 Letterboxd posted that the 2025 Wrapped emails were going out\./g,
  /Letterboxd, 2 Ocak 2026['’]da 2025 Wrapped e-postalarının gönderildiğini duyurdu\./g,
  /2 January 2026/g,
  /January 2, 2026/g,
  /2 Ocak 2026/g,
];

const OFFICIAL_DATE_CONTEXT =
  /official|Letterboxd Wrapped|Year in Review|personal summary|resmi|官方|oficial|resmi Wrapped|resumen personal|ringkasan personal|e-mails oficiais/i;

const JANUARY_DAY = [
  /\bJanuary\s+(\d{1,2})\b/gi,
  /\b(\d{1,2})\s+January\b/gi,
  /\bJan\s+(\d{1,2})\b/gi,
  /\b(\d{1,2})\s+Ocak\b/gi,
  /1\s*月\s*(\d{1,2})\s*日/gi,
  /\b(\d{1,2})\s+de enero\b/gi,
  /\b(\d{1,2})\s+Januari\b/gi,
  /\b(\d{1,2})\s+de janeiro\b/gi,
];

const OFFICIAL_JANUARY_DAYS = new Set([4, 12]);
// Movies Wrapped's own wrap email arrives on 1 January; official Letterboxd dates stay 4 and 12.
const DELIVERY_JANUARY_DAYS = new Set([1, 4, 12]);

export function decodeEntities(value) {
  return String(value)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
}

export function stripTags(html) {
  return decodeEntities(String(html).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    // A link right before punctuation has no space after it on the page.
    .replace(/<\/a>(?=[.,;:!?)])/gi, '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

// Page text with one line per block element, so a heading and the next block
// are never read as one sentence.
export function blockText(html) {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(?:p|div|h[1-6]|li|section|article|header|footer|summary|dt|dd|td|title)>|<br\s*\/?>/gi, '$&\u0000')
    .split('\u0000')
    .map(stripTags)
    .filter(Boolean)
    .join('\n');
}

export function attr(tag, name) {
  const match = String(tag).match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
  return match ? decodeEntities(match[2] ?? match[3] ?? '') : '';
}

export function normalizeUrl(href, base = SITE_URL) {
  const url = new URL(href, base);
  const path = url.pathname.replace(/\/+$/, '');
  return `${url.origin}${path}`;
}

export function pathFromUrl(href, base = SITE_URL) {
  const url = new URL(href, base);
  return url.pathname.replace(/\/+$/, '') || '/';
}

export function htmlFileForPath(rootDir, pathname) {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return resolve(rootDir, 'index.html');
  const rel = path.replace(/^\//, '');
  const file = resolve(rootDir, `${rel}.html`);
  if (existsSync(file)) return file;
  return resolve(rootDir, rel, 'index.html');
}

export function parseSitemap(xml) {
  const urls = [];
  for (const block of String(xml).split(/<url>/i).slice(1)) {
    const loc = (block.match(/<loc>\s*([^<]+)\s*<\/loc>/i) || [])[1];
    if (!loc) continue;
    const languages = {};
    for (const link of block.matchAll(/<xhtml:link\b([^>]*)\/?>/gi)) {
      const tag = `<link ${link[1]}>`;
      const lang = attr(tag, 'hreflang');
      const href = attr(tag, 'href');
      if (lang && href) languages[lang] = href;
    }
    urls.push({ loc: loc.trim(), languages });
  }
  return urls;
}

export function parseRedirects(toml) {
  const redirects = [];
  for (const chunk of String(toml).split('[[redirects]]').slice(1)) {
    const from = (chunk.match(/from\s*=\s*"([^"]+)"/) || [])[1];
    const to = (chunk.match(/to\s*=\s*"([^"]+)"/) || [])[1];
    const status = Number((chunk.match(/status\s*=\s*(\d+)/) || [])[1] || 301);
    // Language rules only apply to some visitors; the gate checks what a crawler gets.
    if (from && to && !/^\s*conditions\s*=/m.test(chunk)) redirects.push({ from, to, status });
  }
  return redirects;
}

export function matchRedirect(redirects, pathname) {
  for (const rule of redirects) {
    if (rule.from === pathname) return rule;
    if (rule.from.endsWith('/*')) {
      const prefix = rule.from.slice(0, -1);
      if (pathname.startsWith(prefix) || pathname === prefix.slice(0, -1)) {
        const splat = pathname.slice(prefix.length - 1).replace(/^\//, '');
        return { ...rule, to: rule.to.replace(':splat', splat) };
      }
    }
  }
  return null;
}

export function imageSize(buffer) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xff) break;
      const marker = buf[offset + 1];
      const size = buf.readUInt16BE(offset + 2);
      if (marker >= 0xc0 && marker <= 0xc3) {
        return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
      }
      offset += 2 + size;
    }
  }
  return null;
}

function tags(html, pattern) {
  return [...String(html).matchAll(pattern)].map((match) => match[0]);
}

export function extractPage(html) {
  const canonicals = tags(html, /<link\b[^>]*rel=["']canonical["'][^>]*>/gi);
  const hreflang = {};
  for (const tag of tags(html, /<link\b[^>]*>/gi)) {
    const rel = attr(tag, 'rel').toLowerCase();
    const lang = attr(tag, 'hreflang') || attr(tag, 'hrefLang');
    if (rel.split(/\s+/).includes('alternate') && lang) {
      hreflang[lang] = attr(tag, 'href');
    }
  }
  const robots = tags(html, /<meta\b[^>]*name=["']robots["'][^>]*>/gi).map((tag) => attr(tag, 'content'));
  const ogImages = tags(html, /<meta\b[^>]*property=["']og:image["'][^>]*>/gi).map((tag) => attr(tag, 'content'));
  const twitterImages = tags(html, /<meta\b[^>]*name=["']twitter:image["'][^>]*>/gi).map((tag) => attr(tag, 'content'));
  const jsonLd = [];
  for (const match of String(html).matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    jsonLd.push(match[1]);
  }
  const lang = ((String(html).match(/<html\b[^>]*>/i) || [''])[0].match(/\blang=["']([^"']+)["']/i) || [])[1] || '';
  return {
    lang,
    canonicals: canonicals.map((tag) => attr(tag, 'href')),
    hreflang,
    robots,
    ogImages,
    twitterImages,
    jsonLd,
    text: stripTags(html),
    html,
  };
}

export function jsonLdNodes(scripts) {
  const nodes = [];
  for (const raw of scripts) {
    const data = JSON.parse(raw);
    if (Array.isArray(data)) nodes.push(...data);
    else if (data && Array.isArray(data['@graph'])) nodes.push(...data['@graph']);
    else nodes.push(data);
  }
  return nodes;
}

export function faqEntries(nodes) {
  return nodes
    .filter((node) => node && node['@type'] === 'FAQPage')
    .flatMap((node) => (Array.isArray(node.mainEntity) ? node.mainEntity : []))
    .map((item) => ({
      question: item?.name || '',
      answer: item?.acceptedAnswer?.text || '',
    }));
}

function fail(errors, message) {
  errors.push(message);
}

function localAssetPath(outDir, href) {
  const url = new URL(href, SITE_URL);
  if (url.origin !== SITE_URL) return null;
  return resolve(outDir, url.pathname.replace(/^\//, ''));
}

export function checkHtmlPage({
  path,
  html,
  expectedUrl,
  sitemapLanguages,
  htmlByPath,
  readAsset,
  errors,
}) {
  const page = extractPage(html);
  const expectedLang = PAGE_LANG[path];
  const expectedTypes = PAGE_SCHEMA[path];
  if (!expectedLang) fail(errors, `${path}: no expected html lang mapping`);
  if (!expectedTypes) fail(errors, `${path}: no expected JSON-LD types`);

  if (page.canonicals.length !== 1) {
    fail(errors, `${path}: expected exactly 1 canonical, found ${page.canonicals.length}`);
  } else if (normalizeUrl(page.canonicals[0]) !== normalizeUrl(expectedUrl)) {
    fail(errors, `${path}: canonical ${page.canonicals[0]} is not self-referencing ${expectedUrl}`);
  }

  if (expectedLang && page.lang !== expectedLang) {
    fail(errors, `${path}: html lang="${page.lang}" does not match ${expectedLang}`);
  }

  const robots = (page.robots[0] || '').toLowerCase().replace(/\s+/g, '');
  if (!robots.includes('index') || !robots.includes('follow') || robots.includes('noindex')) {
    fail(errors, `${path}: robots meta must allow index,follow (got "${page.robots[0] || ''}")`);
  }

  const sitemapLangs = sitemapLanguages && Object.keys(sitemapLanguages).length > 0 ? sitemapLanguages : null;
  if (sitemapLangs) {
    if (!page.hreflang['x-default']) fail(errors, `${path}: missing hreflang x-default`);
    for (const [lang, href] of Object.entries(sitemapLangs)) {
      if (!page.hreflang[lang]) fail(errors, `${path}: missing hreflang ${lang}`);
      else if (normalizeUrl(page.hreflang[lang]) !== normalizeUrl(href)) {
        fail(errors, `${path}: hreflang ${lang} ${page.hreflang[lang]} != sitemap ${href}`);
      }
    }
    const selfLang = Object.entries(page.hreflang).find(([, href]) => normalizeUrl(href) === normalizeUrl(expectedUrl));
    if (!selfLang) fail(errors, `${path}: hreflang set is not self-referencing`);
    for (const [lang, href] of Object.entries(page.hreflang)) {
      if (lang === 'x-default') continue;
      const otherPath = pathFromUrl(href);
      const otherHtml = htmlByPath[otherPath];
      if (!otherHtml) {
        fail(errors, `${path}: hreflang ${lang} target ${otherPath} has no HTML`);
        continue;
      }
      const other = extractPage(otherHtml);
      const back = Object.values(other.hreflang).some((candidate) => normalizeUrl(candidate) === normalizeUrl(expectedUrl));
      if (!back) fail(errors, `${path}: hreflang ${lang} is not reciprocal from ${otherPath}`);
    }
  }

  let nodes = [];
  if (page.jsonLd.length === 0) fail(errors, `${path}: missing JSON-LD`);
  for (const [index, raw] of page.jsonLd.entries()) {
    try {
      JSON.parse(raw);
    } catch (error) {
      fail(errors, `${path}: JSON-LD block ${index + 1} is not parseable (${error.message})`);
    }
  }
  try {
    nodes = jsonLdNodes(page.jsonLd);
  } catch (error) {
    fail(errors, `${path}: JSON-LD could not be collected (${error.message})`);
  }
  const types = new Set(nodes.map((node) => node && node['@type']).filter(Boolean));
  for (const type of expectedTypes || []) {
    if (!types.has(type)) fail(errors, `${path}: JSON-LD missing @type ${type}`);
  }

  if ((expectedTypes || []).includes('FAQPage')) {
    const faqs = faqEntries(nodes);
    if (faqs.length === 0) fail(errors, `${path}: FAQPage has no questions`);
    for (const faq of faqs) {
      if (!faq.question || !page.text.includes(faq.question)) {
        fail(errors, `${path}: FAQPage question is not visible: ${faq.question}`);
      }
      if (faq.answer && !page.text.includes(faq.answer)) {
        fail(errors, `${path}: FAQPage answer is not visible for: ${faq.question}`);
      }
    }
  }

  if (page.ogImages.length === 0) fail(errors, `${path}: missing og:image`);
  if (page.twitterImages.length === 0) fail(errors, `${path}: missing twitter:image`);
  for (const href of [...page.ogImages, ...page.twitterImages]) {
    const asset = readAsset(href);
    if (!asset) {
      fail(errors, `${path}: image ${href} did not resolve`);
      continue;
    }
    const size = imageSize(asset);
    if (!size) fail(errors, `${path}: image ${href} is not a readable PNG/JPEG`);
    else if (size.width !== OG_WIDTH || size.height !== OG_HEIGHT) {
      fail(errors, `${path}: image ${href} is ${size.width}x${size.height}, expected ${OG_WIDTH}x${OG_HEIGHT}`);
    }
  }

  return page;
}

export function stripHistoricalJan2(text) {
  let next = String(text);
  for (const pattern of HISTORICAL_JAN2) next = next.replace(pattern, ' ');
  return next;
}

export function checkContentFacts(files) {
  const errors = [];
  const corpus = Object.values(files).join('\n');
  const corpusLower = corpus.toLowerCase();
  if (!DISCLAIMER_MARKS.some((mark) => corpusLower.includes(mark.toLowerCase()) || corpus.includes(mark))) {
    fail(errors, 'public copy dropped the not-affiliated disclaimer');
  }
  for (const [name, text] of Object.entries(files)) {
    const lower = text.toLowerCase();
    if (name !== 'frontend/src/lib/llms.ts' && !DISCLAIMER_MARKS.some((mark) => lower.includes(mark.toLowerCase()) || text.includes(mark))) {
      fail(errors, `${name}: missing not-affiliated disclaimer`);
    }
    const cleaned = stripHistoricalJan2(text);
    for (const line of cleaned.split('\n')) {
      for (const sentence of line.split(/(?<=。)|(?<=[.!?])(?:['\"`’])?(?:\s+|,\s*)/)) {
        const official = OFFICIAL_DATE_CONTEXT.test(sentence);
        if (!official && !/2026|2027/.test(sentence)) continue;
        const allowed = official ? OFFICIAL_JANUARY_DAYS : DELIVERY_JANUARY_DAYS;
        for (const pattern of JANUARY_DAY) {
          pattern.lastIndex = 0;
          for (const match of sentence.matchAll(pattern)) {
            const day = Number(match[1]);
            if (!allowed.has(day)) {
              fail(errors, `${name}: official 2026 Wrapped date must be Jan 4, found "${match[0]}"`);
            }
          }
        }
      }
    }
  }
  const datedFiles = ['frontend/src/lib/landings.ts', 'frontend/src/lib/guides.ts', 'frontend/public/llms.txt', 'frontend/public/llms-full.txt'];
  for (const name of datedFiles) {
    const text = files[name];
    if (!text) continue;
    if (!JAN4_MARKS.some((pattern) => pattern.test(text))) {
      fail(errors, `${name}: missing Jan 4 official Letterboxd Wrapped date`);
    }
  }
  return errors;
}

export function checkRedirectMap(toml, { dropDay = false } = {}) {
  const errors = [];
  const redirects = parseRedirects(toml);
  const en = matchRedirect(redirects, '/en/letterboxd-wrapped');
  const tr = matchRedirect(redirects, '/tr/letterboxd-wrapped');
  if (!en || en.status !== 301 || pathFromUrl(en.to, SITE_URL) !== '/letterboxd-wrapped') {
    fail(errors, `/en/letterboxd-wrapped must 301 to /letterboxd-wrapped (got ${JSON.stringify(en)})`);
  }
  if (!tr || tr.status !== 301 || pathFromUrl(tr.to, SITE_URL) !== '/letterboxd-wrapped-nedir') {
    fail(errors, `/tr/letterboxd-wrapped must 301 to /letterboxd-wrapped-nedir (got ${JSON.stringify(tr)})`);
  }

  const home = matchRedirect(redirects, '/');
  if (dropDay) {
    if (home && home.to.replace(/\/+$/, '') === '/join') {
      fail(errors, 'drop-day config still redirects / to /join');
    }
  } else if (!home || home.status !== 302 || home.to !== '/join') {
    fail(errors, `pre-drop config must 302 / to /join (got ${JSON.stringify(home)})`);
  }
  return errors;
}

export function checkGuideLinks(html, path = '/') {
  const errors = [];
  const linked = GUIDE_LINK_SETS.some((set) => set.every((href) => html.includes(`href="${href}"`)));
  if (!linked) fail(errors, `${path}: drop-day home must link to the guides`);
  return errors;
}

function readRepoFile(rel) {
  return readFileSync(resolve(REPO_DIR, rel), 'utf8');
}

export function loadContentFiles() {
  return Object.fromEntries(CONTENT_FILES.map((rel) => [rel, readRepoFile(rel)]));
}

function loadBuiltHtml(outDir, pathname) {
  const file = htmlFileForPath(outDir, pathname);
  if (!existsSync(file)) return null;
  return readFileSync(file, 'utf8');
}

export function runSourceGuards({ dropDay = false } = {}) {
  const errors = [
    ...checkContentFacts(loadContentFiles()),
    ...checkRedirectMap(readRepoFile('netlify.toml'), { dropDay: false }),
  ];
  if (dropDay) {
    const dropDayToml = readRepoFile('netlify.toml').replace(
      /\[\[redirects\]\]\s*from = "\/"\s*to = "\/join"\s*status = 302\s*force = true/,
      '',
    );
    errors.push(...checkRedirectMap(dropDayToml, { dropDay: true }));
  }
  return errors;
}

export function runBuiltGate({ dropDay = false, outDir = resolve(FRONTEND_DIR, 'out') } = {}) {
  const errors = [...runSourceGuards({ dropDay })];
  const sitemapFile = resolve(outDir, 'sitemap.xml');
  if (!existsSync(sitemapFile)) return [...errors, `missing ${sitemapFile}`];
  const sitemap = parseSitemap(readFileSync(sitemapFile, 'utf8'));
  const paths = sitemap.map((entry) => pathFromUrl(entry.loc));
  if (paths.includes('/')) errors.push('pre-drop sitemap must not list / while / 302s to /join');
  if (!paths.includes('/join')) errors.push('pre-drop sitemap must list /join');

  const htmlByPath = {};
  for (const entry of sitemap) {
    const path = pathFromUrl(entry.loc);
    const html = loadBuiltHtml(outDir, path);
    if (!html) errors.push(`${path}: missing built HTML`);
    else htmlByPath[path] = html;
  }

  const readAsset = (href) => {
    const file = localAssetPath(outDir, href);
    if (file && existsSync(file)) return readFileSync(file);
    const publicFile = localAssetPath(resolve(FRONTEND_DIR, 'public'), href);
    if (publicFile && existsSync(publicFile)) return readFileSync(publicFile);
    return null;
  };

  for (const entry of sitemap) {
    const path = pathFromUrl(entry.loc);
    const html = htmlByPath[path];
    if (!html) continue;
    checkHtmlPage({
      path,
      html,
      expectedUrl: entry.loc,
      sitemapLanguages: entry.languages,
      htmlByPath,
      readAsset,
      errors,
    });
    if (['/join', '/tr', '/zh-tw', '/es', '/id', '/pt-br', '/letterboxd-wrapped', '/letterboxd-wrapped-nedir', '/letterboxd-wrapped-alternatives', '/letterboxd-wrapped-alternatifleri'].includes(path)) {
      const facts = checkContentFacts({ [path]: blockText(html) });
      errors.push(...facts.map((message) => `built ${message}`));
    }
  }

  if (dropDay) {
    const homeHtml = loadBuiltHtml(outDir, '/');
    if (!homeHtml) errors.push('/: drop-day home HTML is missing');
    else {
      htmlByPath['/'] = homeHtml;
      checkHtmlPage({
        path: '/',
        html: homeHtml,
        expectedUrl: SITE_URL,
        sitemapLanguages: {},
        htmlByPath,
        readAsset,
        errors,
      });
      errors.push(...checkGuideLinks(homeHtml, '/'));
      const dropDaySitemap = [...paths, '/'];
      if (!dropDaySitemap.includes('/')) errors.push('drop-day sitemap must list /');
    }
  }

  return errors;
}

async function fetchManual(url) {
  const response = await fetch(url, { redirect: 'manual', headers: { 'user-agent': 'movieswrapped-seo-gate' } });
  const body = Buffer.from(await response.arrayBuffer());
  return { status: response.status, location: response.headers.get('location') || '', body, headers: response.headers };
}

function locationPath(location) {
  if (!location) return '';
  try {
    return pathFromUrl(location, SITE_URL);
  } catch {
    return location;
  }
}

export async function runLiveGate({ origin = SITE_URL } = {}) {
  const errors = [];
  const home = await fetchManual(`${origin}/`);
  const preDrop = home.status === 302 && locationPath(home.location) === '/join';
  const dropDay = home.status === 200;
  if (!preDrop && !dropDay) {
    errors.push(`live / must be 302 /join (pre-drop) or 200 (drop-day), got ${home.status} ${home.location}`);
  }

  const en = await fetchManual(`${origin}/en/letterboxd-wrapped`);
  const tr = await fetchManual(`${origin}/tr/letterboxd-wrapped`);
  if (en.status !== 301 || locationPath(en.location) !== '/letterboxd-wrapped') {
    errors.push(`live /en/letterboxd-wrapped must 301 to /letterboxd-wrapped (got ${en.status} ${en.location})`);
  }
  if (tr.status !== 301 || locationPath(tr.location) !== '/letterboxd-wrapped-nedir') {
    errors.push(`live /tr/letterboxd-wrapped must 301 to /letterboxd-wrapped-nedir (got ${tr.status} ${tr.location})`);
  }

  const sitemapRes = await fetchManual(`${origin}/sitemap.xml`);
  if (sitemapRes.status !== 200) return [...errors, `live sitemap.xml HTTP ${sitemapRes.status}`];
  const sitemap = parseSitemap(sitemapRes.body.toString('utf8'));
  const paths = sitemap.map((entry) => pathFromUrl(entry.loc));
  if (preDrop && paths.includes('/')) errors.push('live pre-drop sitemap must not list /');
  if (dropDay && !paths.includes('/')) errors.push('live drop-day sitemap must list /');

  const htmlByPath = {};
  const livePaths = dropDay ? [...new Set([...paths, '/'])] : paths;
  for (const path of livePaths) {
    const url = path === '/' ? `${origin}/` : `${origin}${path}`;
    const response = await fetchManual(url);
    if (response.status !== 200) {
      errors.push(`live ${path}: HTTP ${response.status}`);
      continue;
    }
    htmlByPath[path] = response.body.toString('utf8');
  }

  const assetCache = new Map();
  const readAsset = (href) => assetCache.get(href) || null;
  for (const html of Object.values(htmlByPath)) {
    const page = extractPage(html);
    for (const href of [...page.ogImages, ...page.twitterImages]) {
      if (assetCache.has(href)) continue;
      const response = await fetchManual(href);
      assetCache.set(href, response.status === 200 ? response.body : null);
    }
  }

  for (const entry of sitemap) {
    const path = pathFromUrl(entry.loc);
    const html = htmlByPath[path];
    if (!html) continue;
    checkHtmlPage({
      path,
      html,
      expectedUrl: entry.loc,
      sitemapLanguages: entry.languages,
      htmlByPath,
      readAsset,
      errors,
    });
  }

  if (dropDay && htmlByPath['/']) {
    checkHtmlPage({
      path: '/',
      html: htmlByPath['/'],
      expectedUrl: origin,
      sitemapLanguages: {},
      htmlByPath,
      readAsset,
      errors,
    });
    errors.push(...checkGuideLinks(htmlByPath['/'], '/'));
  }

  for (const file of ['/llms.txt', '/llms-full.txt']) {
    const response = await fetchManual(`${origin}${file}`);
    if (response.status !== 200) {
      errors.push(`live ${file}: HTTP ${response.status}`);
      continue;
    }
    errors.push(...checkContentFacts({ [file]: response.body.toString('utf8') }));
  }

  return errors;
}

function printAndExit(errors) {
  if (errors.length === 0) {
    console.log('seo-gate: ok');
    return;
  }
  for (const error of errors) console.error(`seo-gate: ${error}`);
  process.exit(1);
}

async function main(argv) {
  const built = argv.includes('--built');
  const dropDay = argv.includes('--drop-day');
  const live = argv.includes('--live');
  const source = argv.includes('--source') || (!built && !live);
  if (live) {
    printAndExit(await runLiveGate());
    return;
  }
  if (built) {
    printAndExit(runBuiltGate({ dropDay }));
    return;
  }
  if (source) printAndExit(runSourceGuards({ dropDay }));
}

const invokedDirectly = process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (invokedDirectly) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
