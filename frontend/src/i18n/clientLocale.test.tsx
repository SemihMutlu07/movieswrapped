import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { I18nProvider, useI18n } from './I18nProvider';
import { LOCALE_PENDING_ATTR, LOCALE_STORAGE_KEY, resolveClientLocale } from './locales';

function setBrowserLanguage(language: string) {
  vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue([language]);
}

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/join');
  setBrowserLanguage('en-US');
});

afterEach(() => {
  vi.restoreAllMocks();
  document.documentElement.removeAttribute(LOCALE_PENDING_ATTR);
});

describe('resolveClientLocale', () => {
  it('falls back to Turkish when the browser reports no language', () => {
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue([]);
    vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('');
    expect(resolveClientLocale()).toBe('tr');
  });

  it('uses English for any non-Turkish browser language', () => {
    setBrowserLanguage('de-DE');
    expect(resolveClientLocale()).toBe('en');
  });

  it('follows the browser language when nothing was chosen', () => {
    setBrowserLanguage('tr-TR');
    expect(resolveClientLocale()).toBe('tr');
  });

  it('prefers the saved choice over the browser', () => {
    setBrowserLanguage('tr-TR');
    localStorage.setItem(LOCALE_STORAGE_KEY, 'en');
    expect(resolveClientLocale()).toBe('en');
  });

  it('lets ?lang= win and remembers it', () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, 'en');
    window.history.replaceState(null, '', '/join?from=ig&lang=tr');
    expect(resolveClientLocale()).toBe('tr');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('tr');
  });

  it('ignores an unknown ?lang=', () => {
    window.history.replaceState(null, '', '/join?lang=de');
    expect(resolveClientLocale()).toBe('en');
  });
});

function Probe() {
  const { locale, ready, setLocale, t } = useI18n();
  return (
    <div>
      <p data-testid="state">{`${locale}:${ready}`}</p>
      <p data-testid="label">{t('language.label')}</p>
      <button type="button" onClick={() => setLocale('en')}>en</button>
    </div>
  );
}

describe('I18nProvider', () => {
  it('applies the visitor language after hydration and clears the pending flag', () => {
    setBrowserLanguage('tr-TR');
    document.documentElement.setAttribute(LOCALE_PENDING_ATTR, '');
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );
    expect(screen.getByTestId('state')).toHaveTextContent('tr:true');
    expect(document.documentElement.lang).toBe('tr');
    expect(document.documentElement.hasAttribute(LOCALE_PENDING_ATTR)).toBe(false);
  });

  it('switches in place, saves the choice and drops ?lang from the address', () => {
    window.history.replaceState(null, '', '/year?u=ada&lang=tr#top');
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );
    expect(screen.getByTestId('state')).toHaveTextContent('tr:true');
    act(() => screen.getByRole('button', { name: 'en' }).click());
    expect(screen.getByTestId('state')).toHaveTextContent('en:true');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en');
    expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe('/year?u=ada#top');
  });

  it('keeps a pinned language regardless of the browser', () => {
    setBrowserLanguage('tr-TR');
    render(
      <I18nProvider locale="en">
        <Probe />
      </I18nProvider>,
    );
    expect(screen.getByTestId('state')).toHaveTextContent('en:true');
  });
});
