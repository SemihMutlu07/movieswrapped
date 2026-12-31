import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '@/i18n/I18nProvider';

const nav = vi.hoisted(() => ({ pathname: '/' }));

vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
}));

import LanguageSwitcher from './LanguageSwitcher';

function renderSwitcher(pathname: string, variant?: 'fixed' | 'inline') {
  nav.pathname = pathname;
  return render(
    <I18nProvider locale="en">
      <LanguageSwitcher variant={variant} />
    </I18nProvider>,
  );
}

describe('LanguageSwitcher', () => {
  beforeEach(() => {
    nav.pathname = '/';
  });

  it('hides the EN/TR control on the homepage', () => {
    renderSwitcher('/');
    expect(screen.queryByRole('button', { name: 'English' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Turkish' })).not.toBeInTheDocument();
  });

  it('keeps the EN/TR control on the analyzer upload page', () => {
    renderSwitcher('/upload');
    expect(screen.getByRole('button', { name: 'English' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Turkish' })).toBeInTheDocument();
  });

  it('keeps the EN/TR control on guide pages', () => {
    renderSwitcher('/letterboxd-wrapped');
    expect(screen.getByRole('button', { name: 'English' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Turkish' })).toBeInTheDocument();
  });

  it('still hides the fixed control on results', () => {
    renderSwitcher('/results');
    expect(screen.queryByRole('button', { name: 'English' })).not.toBeInTheDocument();
  });

  it('keeps the inline results control', () => {
    renderSwitcher('/results', 'inline');
    expect(screen.getByRole('button', { name: 'English' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Turkish' })).toBeInTheDocument();
  });
});
