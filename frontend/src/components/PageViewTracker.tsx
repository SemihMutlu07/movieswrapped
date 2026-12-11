'use client';

import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

import { LANDING_PATHS } from '@/lib/landings';
import { captureEvent, flushQueue, initPostHog } from '@/lib/posthog';

const PRIVATE_SEARCH_KEYS = new Set(['u', 'user', 'username', 'letterboxd_username', 'email']);

const WAITLIST_PATHS = new Set<string>([LANDING_PATHS.en, LANDING_PATHS.tr]);
const LANDING_PATH_SET = new Set<string>(Object.values(LANDING_PATHS));

/** Hosts that mean an answer engine sent the visit. The full referrer is not stored. */
const AI_REFERRERS: ReadonlyArray<readonly [string, string]> = [
  ['chatgpt.com', 'chatgpt'],
  ['chat.openai.com', 'chatgpt'],
  ['perplexity.ai', 'perplexity'],
  ['gemini.google.com', 'gemini'],
  ['copilot.microsoft.com', 'copilot'],
  ['claude.ai', 'claude'],
  ['you.com', 'you'],
];

export type PageEntry = 'prepared_profile' | 'year' | 'waitlist' | 'landing';

export function aiReferrer(referrer: string): string | null {
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, '');
    for (const [domain, name] of AI_REFERRERS) {
      if (host === domain || host.endsWith(`.${domain}`)) return name;
    }
  } catch {
    return null;
  }
  return null;
}

/** Router pageview props with usernames and emails removed. */
export function pageViewProperties(pathname: string, search: string, referrer = ''): {
  path: string;
  search: string;
  entry?: PageEntry;
  ai_referrer?: string;
} {
  const rawPath = pathname || '/';
  let path = rawPath;
  let entry: PageEntry | undefined;
  const bare = rawPath.replace(/\/+$/, '') || '/';
  if (/^\/u\/[^/]+\/?$/i.test(rawPath)) {
    path = '/u/:user';
    entry = 'prepared_profile';
  } else if (/^\/(?:[a-z]{2}\/)?year\/?$/i.test(rawPath)) {
    entry = 'year';
  } else if (WAITLIST_PATHS.has(bare)) {
    entry = 'waitlist';
  } else if (LANDING_PATH_SET.has(bare)) {
    entry = 'landing';
  }

  const params = new URLSearchParams(search);
  for (const key of [...params.keys()]) {
    if (PRIVATE_SEARCH_KEYS.has(key.toLowerCase())) params.delete(key);
  }

  const safeSearch = params.toString();
  const base = entry ? { path, search: safeSearch, entry } : { path, search: safeSearch };
  const fromAi = aiReferrer(referrer);
  return fromAi ? { ...base, ai_referrer: fromAi } : base;
}

export default function PageViewTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    initPostHog();
    flushQueue();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    captureEvent('$pageview', pageViewProperties(pathname, searchParams?.toString() || '', document.referrer));
  }, [pathname, searchParams]);

  return null;
}
