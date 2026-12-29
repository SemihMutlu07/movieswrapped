import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '@/i18n/I18nProvider';

const nav = vi.hoisted(() => ({ pathname: '/' }));

vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
}));

import LanguageSwitcher from './LanguageSwitcher';

function renderSwitcher(pathname: string, variant?: 'fixed' | 'inline', locale: 'en' | 'tr' = 'en') {
  nav.pathname = pathname;
  window.history.replaceState(null, '', pathname);
  return render(
    <I18nProvider locale={locale}>
      <LanguageSwitcher variant={variant} />
    </I18nProvider>,
  );
}

describe('LanguageSwitcher', () => {
  beforeEach(() => {
    nav.pathname = '/';
    window.history.replaceState(null, '', '/');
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

  it('stays on the join page', () => {
    renderSwitcher('/join', undefined, 'tr');
    expect(screen.getByRole('button', { name: 'İngilizce' })).toBeInTheDocument();
  });

  it('hides the fixed control on year wraps so the story switch is the only one', () => {
    for (const path of ['/year', '/u/semihmutsuz']) {
      const view = renderSwitcher(path, undefined, 'tr');
      expect(view.container.querySelector('button')).toBeNull();
      view.unmount();
    }
  });
});
