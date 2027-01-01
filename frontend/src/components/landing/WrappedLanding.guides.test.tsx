import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { I18nProvider } from '@/i18n/I18nProvider';
import { GuideLinks } from './WrappedLanding';

describe('homepage guide links', () => {
  it.each([
    ['en', 'Guides', ['/letterboxd-wrapped', '/letterboxd-wrapped-alternatives', '/export-letterboxd-data', '/cinema-scale']],
    ['tr', 'Rehberler', ['/letterboxd-wrapped-nedir', '/letterboxd-wrapped-alternatifleri', '/letterboxd-verisi-disa-aktarma', '/sinema-olcegi']],
  ] as const)('links to the %s guides', (locale, label, hrefs) => {
    render(
      <I18nProvider locale={locale}>
        <GuideLinks />
      </I18nProvider>,
    );
    const nav = screen.getByRole('navigation', { name: label });
    expect(Array.from(nav.querySelectorAll('a')).map((a) => a.getAttribute('href'))).toEqual(hrefs);
  });
});
