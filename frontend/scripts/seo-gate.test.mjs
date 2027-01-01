import { describe, expect, it } from 'vitest';

import {
  checkContentFacts,
  blockText,
  checkGuideLinks,
  checkHtmlPage,
  checkRedirectMap,
  extractPage,
  imageSize,
  parseRedirects,
  parseSitemap,
  runSourceGuards,
  stripTags,
} from './seo-gate.mjs';

const PRE_DROP_TOML = `
[[redirects]]
  from = "/tr/letterboxd-wrapped"
  to = "/letterboxd-wrapped-nedir"
  status = 301
  force = true

[[redirects]]
  from = "/en/*"
  to = "/:splat"
  status = 301
  force = true

[[redirects]]
  from = "/"
  to = "/join"
  status = 302
  force = true
`;

function png(width, height) {
  const buf = Buffer.alloc(24);
  buf[0] = 0x89;
  buf[1] = 0x50;
  buf[2] = 0x4e;
  buf[3] = 0x47;
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

function landingHtml({ canonical = 'https://movieswrapped.com/join', robots = 'index, follow', lang = 'en' } = {}) {
  return `<!DOCTYPE html><html lang="${lang}"><head>
    <link rel="canonical" href="${canonical}"/>
    <link rel="alternate" hrefLang="en" href="https://movieswrapped.com/join"/>
    <link rel="alternate" hrefLang="tr" href="https://movieswrapped.com/tr"/>
    <link rel="alternate" hrefLang="x-default" href="https://movieswrapped.com/join"/>
    <meta name="robots" content="${robots}"/>
    <meta property="og:image" content="https://movieswrapped.com/assets/og-image-1200x630.png"/>
    <meta name="twitter:image" content="https://movieswrapped.com/assets/og-image-1200x630.png"/>
    <script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebSite' },
        { '@type': 'Organization' },
        { '@type': 'WebApplication' },
        {
          '@type': 'FAQPage',
          mainEntity: [{ '@type': 'Question', name: 'Where is Letterboxd Wrapped?', acceptedAnswer: { text: 'In the app.' } }],
        },
      ],
    })}</script>
  </head><body>
    <details><summary>Where is Letterboxd Wrapped?</summary><p>In the app.</p></details>
    <p>Movies Wrapped is not affiliated with Letterboxd. Official emails go out on 4 January 2027.</p>
  </body></html>`;
}

describe('seo gate parsers', () => {
  it('reads sitemap loc and hreflang alternates', () => {
    const entries = parseSitemap(`
      <urlset>
        <url>
          <loc>https://movieswrapped.com/join</loc>
          <xhtml:link rel="alternate" hreflang="en" href="https://movieswrapped.com/join" />
          <xhtml:link rel="alternate" hreflang="x-default" href="https://movieswrapped.com/join" />
        </url>
      </urlset>
    `);
    expect(entries).toHaveLength(1);
    expect(entries[0].languages.en).toBe('https://movieswrapped.com/join');
  });

  it('reads PNG dimensions from the IHDR chunk', () => {
    expect(imageSize(png(1200, 630))).toEqual({ width: 1200, height: 630 });
  });
});

describe('built HTML page checks', () => {
  const htmlByPath = {
    '/join': landingHtml(),
    '/tr': landingHtml({ canonical: 'https://movieswrapped.com/tr', lang: 'tr' }).replaceAll(
      'Where is Letterboxd Wrapped?',
      'Where is Letterboxd Wrapped?',
    ),
  };
  htmlByPath['/tr'] = `<!DOCTYPE html><html lang="tr"><head>
    <link rel="canonical" href="https://movieswrapped.com/tr"/>
    <link rel="alternate" hrefLang="en" href="https://movieswrapped.com/join"/>
    <link rel="alternate" hrefLang="tr" href="https://movieswrapped.com/tr"/>
    <link rel="alternate" hrefLang="x-default" href="https://movieswrapped.com/join"/>
    <meta name="robots" content="index, follow"/>
    <meta property="og:image" content="https://movieswrapped.com/assets/og-image-1200x630.png"/>
    <meta name="twitter:image" content="https://movieswrapped.com/assets/og-image-1200x630.png"/>
    <script type="application/ld+json">${JSON.stringify({
      '@graph': [
        { '@type': 'WebSite' },
        { '@type': 'Organization' },
        { '@type': 'WebApplication' },
        { '@type': 'FAQPage', mainEntity: [{ name: 'Where is Letterboxd Wrapped?', acceptedAnswer: { text: 'In the app.' } }] },
      ],
    })}</script>
  </head><body><p>Where is Letterboxd Wrapped? In the app.</p></body></html>`;

  const base = {
    path: '/join',
    html: landingHtml(),
    expectedUrl: 'https://movieswrapped.com/join',
    sitemapLanguages: {
      en: 'https://movieswrapped.com/join',
      tr: 'https://movieswrapped.com/tr',
      'x-default': 'https://movieswrapped.com/join',
    },
    htmlByPath,
    readAsset: () => png(1200, 630),
  };

  it('accepts a self-canonical indexable landing with matching FAQ schema', () => {
    const errors = [];
    checkHtmlPage({ ...base, errors });
    expect(errors).toEqual([]);
  });

  it('fails accidental noindex, a second canonical, and a missing FAQ question', () => {
    const errors = [];
    checkHtmlPage({
      ...base,
      html: landingHtml({ robots: 'noindex, follow' }).replace(
        '</head>',
        '<link rel="canonical" href="https://movieswrapped.com/join"/></head>',
      ).replace('<summary>Where is Letterboxd Wrapped?</summary>', '<summary>A different question</summary>'),
      errors,
    });
    expect(errors.some((error) => error.includes('index,follow'))).toBe(true);
    expect(errors.some((error) => error.includes('exactly 1 canonical'))).toBe(true);
    expect(errors.some((error) => error.includes('FAQPage question is not visible'))).toBe(true);
  });

  it('fails an OG image that is not 1200x630', () => {
    const errors = [];
    checkHtmlPage({ ...base, readAsset: () => png(800, 600), errors });
    expect(errors.some((error) => error.includes('1200x630'))).toBe(true);
  });
});

describe('content facts and redirects', () => {
  it('keeps the historical 2 January 2026 mention and requires Jan 4 plus the disclaimer', () => {
    const errors = checkContentFacts({
      'frontend/src/lib/landings.ts':
        'Official emails go out on 4 January 2027. Movies Wrapped is not affiliated with Letterboxd.',
      'frontend/src/lib/guides.ts':
        'On 2 January 2026 Letterboxd posted that the 2025 Wrapped emails were going out. This year the personal summary is on 4 January 2027. Movies Wrapped is not affiliated with Letterboxd.',
      'frontend/public/llms.txt':
        'Letterboxd Wrapped emails on 4 January. Movies Wrapped is not affiliated with Letterboxd.',
      'frontend/public/llms-full.txt':
        'Official Wrapped emails go out on 4 January 2027. On 2 January 2026 Letterboxd posted that the 2025 Wrapped emails were going out. Not affiliated with Letterboxd.',
    });
    expect(errors).toEqual([]);
  });

  it('keeps a countdown block apart from the heading above it', () => {
    const page = '<h2>Letterboxd Wrapped 2026</h2><p>It drops on January 1.</p><p>Not affiliated with Letterboxd.</p>';
    expect(checkContentFacts({ '/join': blockText(page) })).toEqual([]);
    const wrong = '<p>Letterboxd Wrapped official emails go out on January 1.</p><p>Not affiliated with Letterboxd.</p>';
    expect(checkContentFacts({ '/join': blockText(wrong) }).some((error) => error.includes('Jan 4'))).toBe(true);
  });

  it('allows the Movies Wrapped delivery on Jan 1 but still rejects a Jan 1 official date', () => {
    expect(checkContentFacts({
      'frontend/src/lib/landings.ts':
        'Letterboxd Wrapped official emails go out on 4 January 2027. Movies Wrapped is the free fan-made alternative, emailed on 1 January 2027. Not affiliated with Letterboxd.',
    })).toEqual([]);
    const officialJan1 = checkContentFacts({
      'frontend/src/lib/landings.ts':
        'Letterboxd Wrapped official emails go out on 1 January 2027. Movies Wrapped is not affiliated with Letterboxd.',
    });
    expect(officialJan1.some((error) => error.includes('Jan 4'))).toBe(true);
  });

  it('fails a 2026 official date other than Jan 4 and a dropped disclaimer', () => {
    const dateErrors = checkContentFacts({
      'frontend/src/lib/guides.ts':
        'Letterboxd Wrapped official emails go out on January 2, 2027. Movies Wrapped is not affiliated with Letterboxd.',
    });
    expect(dateErrors.some((error) => error.includes('Jan 4'))).toBe(true);

    const disclaimerErrors = checkContentFacts({
      'frontend/public/llms.txt': 'Letterboxd Wrapped emails on 4 January. Movies Wrapped is a fan project.',
    });
    expect(disclaimerErrors.some((error) => error.includes('disclaimer'))).toBe(true);
  });

  it('requires the legacy 301s and matches pre-drop vs drop-day home redirects', () => {
    expect(checkRedirectMap(PRE_DROP_TOML)).toEqual([]);
    expect(checkRedirectMap(PRE_DROP_TOML, { dropDay: true }).some((error) => error.includes('drop-day'))).toBe(true);
    const dropDayToml = PRE_DROP_TOML.replace(/from = "\/"[\s\S]*status = 302/, '');
    expect(checkRedirectMap(dropDayToml, { dropDay: true })).toEqual([]);
    expect(parseRedirects(PRE_DROP_TOML).some((rule) => rule.from === '/en/*')).toBe(true);
  });

  it('requires drop-day home HTML to link to the guides', () => {
    expect(checkGuideLinks('<a href="/letterboxd-wrapped"></a>', '/').length).toBeGreaterThan(0);
    expect(
      checkGuideLinks(
        '<a href="/letterboxd-wrapped"></a><a href="/letterboxd-wrapped-alternatives"></a><a href="/export-letterboxd-data"></a><a href="/cinema-scale"></a>',
        '/',
      ),
    ).toEqual([]);
  });
});

describe('repository source guards', () => {
  it('accepts the current landings, guides, llms.txt, and Netlify redirect map', () => {
    expect(runSourceGuards({ dropDay: true })).toEqual([]);
  });
});

describe('extractPage', () => {
  it('reads Next-style hrefLang alternates', () => {
    const page = extractPage(landingHtml());
    expect(page.lang).toBe('en');
    expect(page.hreflang['x-default']).toBe('https://movieswrapped.com/join');
    expect(page.canonicals).toEqual(['https://movieswrapped.com/join']);
  });
});

describe('language redirects and links in copy', () => {
  it('ignores rules that only apply to one browser language', () => {
    const toml = `
[[redirects]]
  from = "/"
  to = "/tr"
  status = 302
  force = true
  conditions = {Language = ["tr"]}
${PRE_DROP_TOML}`;
    expect(checkRedirectMap(toml)).toEqual([]);
    expect(parseRedirects(toml).some((rule) => rule.to === '/tr')).toBe(false);
  });

  it('reads a link before a full stop like a browser does', () => {
    expect(stripTags('<p>Join at <a href="/join">movieswrapped.com/join</a>. It is free.</p>')).toBe('Join at movieswrapped.com/join. It is free.');
  });
});
