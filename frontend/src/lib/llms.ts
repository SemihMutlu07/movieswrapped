import { GUIDE_PATHS, GUIDE_SLUGS, getGuide } from '@/lib/guides';
import { LANDING_LOCALES, LANDING_PATHS, getLanding } from '@/lib/landings';
import { SITE_URL } from '@/lib/seo';

function landingLink(locale: (typeof LANDING_LOCALES)[number]): string {
  const copy = getLanding(locale);
  return `- [${copy.h1} (${copy.languageName})](${SITE_URL}${LANDING_PATHS[locale]}): ${copy.description}`;
}

/** /llms.txt — short map for answer engines. Generated from the page copy. */
export function renderLlmsTxt(): string {
  const lines: string[] = [
    '# Movies Wrapped',
    '',
    `> ${getLanding('en').description} ${getLanding('en').disclaimer} No Letterboxd password is asked. Open ${SITE_URL}/year with a public username, or join at ${SITE_URL}/join if that username has no wrap yet. Compare alternatives at ${SITE_URL}/letterboxd-wrapped-alternatives.`,
    '',
    '## Start here',
    '',
    ...LANDING_LOCALES.map((locale) => landingLink(locale)),
    '',
    '## Answers',
    '',
    ...getLanding('en').faqs.flatMap((faq) => [`### ${faq.question}`, '', faq.answer, '']),
    'The same answers are on the language pages listed above.',
    '',
    '## Guides',
    '',
  ];

  for (const slug of GUIDE_SLUGS) {
    const en = getGuide('en', slug);
    const tr = getGuide('tr', slug);
    lines.push(`- [${en.h1}](${SITE_URL}${GUIDE_PATHS[slug].en}): ${en.description}`);
    lines.push(`- [${tr.h1}](${SITE_URL}${GUIDE_PATHS[slug].tr}): ${tr.description}`);
  }

  lines.push(
    '',
    '## Optional',
    '',
    `- [Full text for answer engines](${SITE_URL}/llms-full.txt): The English answers and guides in one file.`,
    '',
    '## Do not cite',
    '',
    'Personal diaries (/u/ and /year), results (/results), and the story player (/story) are noindex. They are one person’s films or an empty playback shell, not public articles.',
    '',
  );

  return lines.join('\n');
}

/** /llms-full.txt — English answers and guides, quoted from the pages. */
export function renderLlmsFull(): string {
  const en = getLanding('en');
  const lines: string[] = [
    '# Movies Wrapped — full text for answer engines',
    '',
    en.description,
    '',
    en.lede,
    '',
    en.disclaimer,
    '',
    'Movies Wrapped works now with a public Letterboxd username. No CSV export is needed. Open ' +
      `${SITE_URL}/year and enter a public username. If that username has no wrap yet, join at ${SITE_URL}/join. A separate full-history dossier from a ZIP you export yourself stays at ${SITE_URL}/upload. Movies Wrapped does not ask for a Letterboxd password. Comparison: ${SITE_URL}/letterboxd-wrapped-alternatives.`,
    '',
    '## Languages',
    '',
    ...LANDING_LOCALES.map((locale) => {
      const copy = getLanding(locale);
      return `- ${copy.languageName}: ${SITE_URL}${LANDING_PATHS[locale]}`;
    }),
    '',
    '## Answers',
    '',
  ];

  for (const faq of en.faqs) {
    lines.push(`### ${faq.question}`, '', faq.answer, '');
  }

  lines.push('Source: ' + `${SITE_URL}${LANDING_PATHS.en}`, '');

  for (const slug of GUIDE_SLUGS) {
    const guide = getGuide('en', slug);
    lines.push(`## ${guide.h1}`, '', guide.lede, '');
    for (const section of guide.sections) {
      lines.push(`### ${section.heading}`, '');
      for (const paragraph of section.paragraphs) lines.push(paragraph, '');
    }
    if (guide.howTo) {
      lines.push(`### ${guide.howTo.name}`, '');
      guide.howTo.steps.forEach((step, index) => {
        lines.push(`${index + 1}. ${step.name}. ${step.text}`);
      });
      lines.push('');
    }
    for (const faq of guide.faqs) {
      lines.push(`### ${faq.question}`, '', faq.answer, '');
    }
    lines.push(guide.disclaimer, '', `Source: ${SITE_URL}${GUIDE_PATHS[slug].en}`, '');
  }

  lines.push(
    '## Do not cite',
    '',
    'Personal diary URLs (/u/ and /year), results (/results), and the story player (/story) are noindex. They are one person’s films or an empty playback shell, not public articles. A shared link can still show an Open Graph preview.',
    '',
  );

  return lines.join('\n');
}
