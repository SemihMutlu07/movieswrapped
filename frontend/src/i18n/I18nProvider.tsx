'use client';

import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { type MessageKey } from './catalogs';
import { createTranslator, type Translator } from './createTranslator';
import {
  DEFAULT_LOCALE,
  LOCALE_PENDING_ATTR,
  LOCALE_QUERY_PARAM,
  resolveClientLocale,
  saveLocaleChoice,
  type Locale,
} from './locales';
import type { MessageValues, PluralForms } from './interpolate';

export type I18nValue = Translator & {
  /** Switch language in place and remember it for later visits. */
  setLocale: (next: Locale) => void;
  /** False until the visitor's language is known. Effects that report the
   *  locale (analytics) wait for it so they do not fire once per language. */
  ready: boolean;
};

const I18nContext = createContext<I18nValue | null>(null);

function applyDocumentLocale(locale: Locale) {
  document.documentElement.lang = locale;
  document.documentElement.removeAttribute(LOCALE_PENDING_ATTR);
}

/**
 * URLs carry no language. Static HTML is rendered in the default language and
 * the visitor's choice (?lang=, then the saved choice, then the browser) is
 * applied right after hydration. Pass `locale` to pin one (dev pages, tests).
 */
export function I18nProvider({ locale: pinned, children }: { locale?: Locale; children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(pinned ?? DEFAULT_LOCALE);
  const [ready, setReady] = useState(Boolean(pinned));

  useEffect(() => {
    if (pinned) {
      setLocaleState(pinned);
      setReady(true);
      return;
    }
    const resolved = resolveClientLocale();
    // A transition, not a sync update: React first finishes hydrating any
    // Suspense boundaries still showing server HTML, so the new language
    // never meets English markup mid-hydration (React error #418).
    startTransition(() => {
      setLocaleState(resolved);
      setReady(true);
    });
  }, [pinned]);

  // After the visitor's language has committed: set <html lang> and show the
  // page (the boot script hid it while a non-default language was pending).
  useEffect(() => {
    if (ready && !pinned) applyDocumentLocale(locale);
  }, [locale, ready, pinned]);

  const setLocale = useCallback((next: Locale) => {
    saveLocaleChoice(next);
    const url = new URL(window.location.href);
    if (url.searchParams.has(LOCALE_QUERY_PARAM)) {
      url.searchParams.delete(LOCALE_QUERY_PARAM);
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    }
    setLocaleState(next);
  }, []);

  const value = useMemo<I18nValue>(
    () => ({ ...createTranslator(locale), setLocale, ready }),
    [locale, setLocale, ready],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used inside I18nProvider');
  return value;
}

/** Story cards also render in the lab, which has no provider. */
export function useOptionalI18n(): I18nValue | null {
  return useContext(I18nContext);
}

export type { MessageKey, MessageValues, PluralForms };
