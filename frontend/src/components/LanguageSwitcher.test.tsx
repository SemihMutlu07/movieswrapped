import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '@/i18n/I18nProvider';

const nav = vi.hoisted(() => ({
  pathname: '/',
}));

vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
}));

import LanguageSwitcher from './LanguageSwitcher';

describe('LanguageSwitcher', () => {
  beforeEach(() => {
    nav.pathname = '/';
    localStorage.setItem('mw_locale', 'en');
  });

  it('stays on the homepage', () => {
    render(
      <I18nProvider locale="en">
        <LanguageSwitcher />
      </I18nProvider>,
    );
    expect(screen.getByRole('button', { name: 'English' })).toBeInTheDocument();
  });

  it('hides the site control on the year wrap, including the static /year.html path', () => {
    nav.pathname = '/year.html';
    const { container } = render(
      <I18nProvider locale="en">
        <LanguageSwitcher />
      </I18nProvider>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('hides the site control on prepared /u/ pages', () => {
    nav.pathname = '/u/semihmutsuz';
    const { container } = render(
      <I18nProvider locale="en">
        <LanguageSwitcher />
      </I18nProvider>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
