import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LANDING_LOCALES } from '@/lib/landings';

import WrapPreview from './WrapPreview';

const EN_SHOTS = ['/join-wrap/cover.webp', '/join-wrap/five-stars.webp', '/join-wrap/movie-type.webp'];
const TR_SHOTS = ['/join-wrap/tr/cover.webp', '/join-wrap/tr/five-stars.webp', '/join-wrap/tr/movie-type.webp'];
const PUBLIC = resolve(__dirname, '../../../public');

function shotsFor(locale: (typeof LANDING_LOCALES)[number]) {
  return locale === 'tr' ? TR_SHOTS : EN_SHOTS;
}

function expectWebpSetUnder300Kb(shots: string[]) {
  let total = 0;
  for (const src of shots) {
    const file = resolve(PUBLIC, src.slice(1));
    const bytes = statSync(file).size;
    total += bytes;
    expect(bytes).toBeGreaterThan(1000);
    const header = readFileSync(file).subarray(0, 12).toString('ascii');
    expect(header.startsWith('RIFF')).toBe(true);
    expect(header.includes('WEBP')).toBe(true);
  }
  expect(total).toBeLessThan(300 * 1024);
}

describe('WrapPreview', () => {
  it.each(LANDING_LOCALES)('shows three real wrap screens on the %s landing', (locale) => {
    render(<WrapPreview locale={locale} />);

    const images = screen.getAllByRole('img');
    expect(images).toHaveLength(3);
    expect(images.map((image) => image.getAttribute('src'))).toEqual(shotsFor(locale));
    for (const image of images) {
      expect(image).toHaveAttribute('loading', 'eager');
      expect(image.getAttribute('alt') ?? '').toMatch(/semihmutsuz/i);
    }
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
    expect(document.body.textContent).toMatch(/@semihmutsuz/);
    expect(document.body.textContent).not.toMatch(/166|Another Round|August|Ağustos/);
  });

  it('shows Turkish wrap screens on the Turkish landing', () => {
    render(<WrapPreview locale="tr" />);
    expect(screen.getAllByRole('img').map((image) => image.getAttribute('src'))).toEqual(TR_SHOTS);
    expect(screen.getByRole('img', { name: /Tam gün bilet/ })).toBeInTheDocument();
  });

  it('ships eager wrap shots from @semihmutsuz only, under 300 KB together', () => {
    expectWebpSetUnder300Kb(EN_SHOTS);
    expectWebpSetUnder300Kb(TR_SHOTS);
  });
});
