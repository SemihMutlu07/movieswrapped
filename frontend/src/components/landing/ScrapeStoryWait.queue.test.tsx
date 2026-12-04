import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '@/i18n/I18nProvider';
import ErrorBanner from '@/components/ErrorBanner';
import { normalizeError } from '@/lib/errors';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

describe('offline and full-queue fallback UX', () => {
  it('offers bookmarklet and ZIP when live scan is offline', () => {
    const error = normalizeError(Object.assign(new Error('Live scan is offline right now.'), { code: 'desktop_worker_offline' }));
    render(
      <I18nProvider locale="en">
        <ErrorBanner error={error} onDismiss={() => {}} onUpload={() => {}} />
      </I18nProvider>,
    );
    expect(screen.getByRole('link', { name: /bookmarklet/i })).toHaveAttribute('href', '/import');
    expect(screen.getByRole('button', { name: /upload export zip/i })).toBeInTheDocument();
  });

  it('offers bookmarklet and ZIP when the live queue is full', () => {
    const error = normalizeError(Object.assign(new Error('Live scan is full right now.'), { code: 'queue_full' }));
    render(
      <I18nProvider locale="en">
        <ErrorBanner error={error} onDismiss={() => {}} onUpload={() => {}} />
      </I18nProvider>,
    );
    expect(screen.getByRole('link', { name: /bookmarklet/i })).toHaveAttribute('href', '/import');
    expect(screen.getByRole('button', { name: /upload export zip/i })).toBeInTheDocument();
  });
});
