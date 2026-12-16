'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { useI18n } from './I18nProvider';
import { formatMessage, type MessageValues } from './interpolate';
import { joinCatalogs, type JoinKey, type JoinLocale } from './joinCatalogs';
import type { Locale } from './locales';

const JoinLocaleContext = createContext<JoinLocale | null>(null);

/** Set on the landings whose language the main site does not have. */
export function JoinLocaleProvider({ locale, children }: { locale: JoinLocale | null; children: ReactNode }) {
  return <JoinLocaleContext.Provider value={locale}>{children}</JoinLocaleContext.Provider>;
}

type JoinI18n = {
  locale: Locale | JoinLocale;
  ready: boolean;
  t: (key: JoinKey, values?: MessageValues) => string;
};

/** useI18n for the signup: the landing's own language, else the site's. */
export function useJoinI18n(): JoinI18n {
  const site = useI18n();
  const own = useContext(JoinLocaleContext);
  return useMemo(
    () =>
      own
        ? { locale: own, ready: true, t: (key, values) => formatMessage(joinCatalogs[own][key], values) }
        : { locale: site.locale, ready: site.ready, t: site.t },
    [own, site.locale, site.ready, site.t],
  );
}
