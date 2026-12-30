import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LANDING_LOCALES, getLanding } from '@/lib/landings';

import LandingExplainer from './LandingExplainer';

describe('LandingExplainer', () => {
  it.each(LANDING_LOCALES)('hides the language pills on the %s landing and keeps crawlable copy', (locale) => {
    const copy = getLanding(locale);
    render(<LandingExplainer locale={locale} />);

    expect(screen.queryByRole('navigation', { name: copy.languagesLabel })).not.toBeInTheDocument();
    for (const item of LANDING_LOCALES) {
      expect(screen.queryByRole('link', { name: getLanding(item).shortLabel })).not.toBeInTheDocument();
    }

    expect(screen.getByText(copy.lede)).toBeInTheDocument();
    expect(screen.getAllByText(copy.faqs[0].question).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: copy.privacyLabel })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: 'MoviesWrapped' })).toHaveAttribute('href', expect.stringMatching(/^\//));
    expect(screen.getAllByRole('img')).toHaveLength(3);
  });
});
