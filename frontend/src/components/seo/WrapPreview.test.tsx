import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LANDING_LOCALES } from '@/lib/landings';

import WrapPreview from './WrapPreview';

const SHOTS = ['/join-wrap/cover.webp', '/join-wrap/five-stars.webp', '/join-wrap/movie-type.webp'];
const PUBLIC = resolve(__dirname, '../../../public');

describe('WrapPreview', () => {
  it.each(LANDING_LOCALES)('shows three real wrap screens on the %s landing', (locale) => {
    render(<WrapPreview locale={locale} />);

    const images = screen.getAllByRole('img');
    expect(images).toHaveLength(3);
    expect(images.map((image) => image.getAttribute('src'))).toEqual(SHOTS);
    for (const image of images) {
      expect(image).toHaveAttribute('loading', 'eager');
      expect(image.getAttribute('alt') ?? '').toMatch(/semihmutsuz/i);
    }
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
    expect(document.body.textContent).toMatch(/@semihmutsuz/);
    expect(document.body.textContent).not.toMatch(/166|Another Round|August|Ağustos/);
  });

  it('ships eager wrap shots from @semihmutsuz only, under 300 KB together', () => {
    let total = 0;
    for (const src of SHOTS) {
      const file = resolve(PUBLIC, src.slice(1));
      const bytes = statSync(file).size;
      total += bytes;
      expect(bytes).toBeGreaterThan(1000);
      const header = readFileSync(file).subarray(0, 12).toString('ascii');
      expect(header.startsWith('RIFF')).toBe(true);
      expect(header.includes('WEBP')).toBe(true);
    }
    expect(total).toBeLessThan(300 * 1024);
  });
});
