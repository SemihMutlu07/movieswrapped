'use client';

import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

import { captureEvent, flushQueue, initPostHog } from '@/lib/posthog';

const PRIVATE_SEARCH_KEYS = new Set(['u', 'user', 'username', 'letterboxd_username', 'email']);

export type PageEntry = 'prepared_profile' | 'year' | 'waitlist';

/** Router pageview props with usernames and emails removed. */
export function pageViewProperties(pathname: string, search: string): {
  path: string;
  search: string;
  entry?: PageEntry;
} {
  const rawPath = pathname || '/';
  let path = rawPath;
  let entry: PageEntry | undefined;
  if (/^\/u\/[^/]+\/?$/i.test(rawPath)) {
    path = '/u/:user';
    entry = 'prepared_profile';
  } else if (/^\/(?:[a-z]{2}\/)?year\/?$/i.test(rawPath)) {
    entry = 'year';
  } else if (/^\/(?:[a-z]{2}\/)?join\/?$/i.test(rawPath)) {
    entry = 'waitlist';
  }

  const params = new URLSearchParams(search);
  for (const key of [...params.keys()]) {
    if (PRIVATE_SEARCH_KEYS.has(key.toLowerCase())) params.delete(key);
  }

  const safeSearch = params.toString();
  return entry ? { path, search: safeSearch, entry } : { path, search: safeSearch };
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
    captureEvent('$pageview', pageViewProperties(pathname, searchParams?.toString() || ''));
  }, [pathname, searchParams]);

  return null;
}
