export const locales = ['en', 'tr'] as const;

export type Locale = (typeof locales)[number];

/** Static HTML is Turkish: most visitors are Turkish, so they see content
 *  with no wait. Others switch on the client. */
export const DEFAULT_LOCALE: Locale = 'tr';
export const LOCALE_STORAGE_KEY = 'mw_locale';

export function isLocale(value: string | null | undefined): value is Locale {
  return locales.includes(value as Locale);
}

/** Browser language: tr* → Turkish, anything else → English, none → default. */
export function localeFromLanguage(value: string | null | undefined): Locale {
  if (!value) return DEFAULT_LOCALE;
  return value.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}



/** `?lang=tr` in a link (emails, phone→desktop handoff) picks the language and sticks. */
export const LOCALE_QUERY_PARAM = 'lang';

/** Set on <html> while a non-default language is being applied, so the
 *  Turkish static HTML never flashes for English visitors. */
export const LOCALE_PENDING_ATTR = 'data-mw-locale-pending';

/** Remember an explicit choice (toggle). Storage can be blocked; that is fine. */
export function saveLocaleChoice(locale: Locale): void {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // The choice still applies to this page.
  }
}

export function resolveClientLocale(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  const fromQuery = new URLSearchParams(window.location.search).get(LOCALE_QUERY_PARAM);
  if (isLocale(fromQuery)) {
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, fromQuery);
    } catch {
      // Storage can be blocked; the query still decides this visit.
    }
    return fromQuery;
  }
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(LOCALE_STORAGE_KEY);
  } catch {
    stored = null;
  }
  if (isLocale(stored)) return stored;
  return localeFromLanguage(navigator.languages?.[0] ?? navigator.language);
}

/** Inline <head> script: the same decision as resolveClientLocale, before paint. */
export const LOCALE_BOOT_SCRIPT = `(function(){try{var d=document.documentElement,l=null,q=new URLSearchParams(location.search).get('${LOCALE_QUERY_PARAM}');if(q==='en'||q==='tr'){l=q}else{var s=null;try{s=localStorage.getItem('${LOCALE_STORAGE_KEY}')}catch(e){}if(s==='en'||s==='tr'){l=s}else{var n=(navigator.languages&&navigator.languages[0])||navigator.language||'';l=!n?'${DEFAULT_LOCALE}':n.toLowerCase().indexOf('tr')===0?'tr':'en'}}d.lang=l;if(l!=='${DEFAULT_LOCALE}'){d.setAttribute('${LOCALE_PENDING_ATTR}','');setTimeout(function(){d.removeAttribute('${LOCALE_PENDING_ATTR}')},2500)}}catch(e){}})();`;
