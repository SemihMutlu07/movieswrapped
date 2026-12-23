import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '@/i18n/I18nProvider';

import LanguageSwitcher from './LanguageSwitcher';

const nav = vi.hoisted(() => ({ pathname: '/year.html' }));

vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
}));

describe('LanguageSwitcher', () => {
  it('hides the fixed charcoal switcher on the year.html wrap path', () => {
    nav.pathname = '/year.html';
    const { container } = render(
      <I18nProvider locale="en">
        <LanguageSwitcher />
      </I18nProvider>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('still shows the fixed switcher on the join page', () => {
    nav.pathname = '/join';
    render(
      <I18nProvider locale="en">
        <LanguageSwitcher />
      </I18nProvider>,
    );
    expect(screen.getByRole('button', { name: /english/i })).toBeInTheDocument();
  });
});
