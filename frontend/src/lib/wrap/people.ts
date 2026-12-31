'use client'

import { useEffect, useState } from 'react'

import { searchPerson } from '@/lib/api'

export type PersonRole = 'actor' | 'director'

const cache = new Map<string, Promise<string | null>>()
const resolved = new Map<string, string>()
const localPortraits = new Map<string, string>()

/** Register local demo portraits (e.g. /demo/smt-media/...) for offline/mobile preview. */
export function registerLocalPortraits(entries: Record<string, string>): void {
  for (const [key, path] of Object.entries(entries)) {
    if (typeof path === 'string' && path.startsWith('/')) {
      localPortraits.set(key, path)
      resolved.set(key, path)
      cache.set(key, Promise.resolve(path))
    }
  }
}

async function fetchPersonPhotoOnce(name: string, role: PersonRole): Promise<{ url: string | null, retryable: boolean }> {
  try {
    const data: unknown = await searchPerson(name, role)
    const obj = data && typeof data === 'object' ? (data as { url?: unknown, error?: unknown }) : null
    const url = obj?.url
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
      return { url: url.replace('/w300', '/h632'), retryable: false }
    }
    return { url: null, retryable: Boolean(obj?.error) }
  } catch {
    return { url: null, retryable: true }
  }
}

/** The TMDB 2:3 portrait (h632), or null when TMDB has no photo for this name. Retries once on transient errors. */
export function personPhoto(name: string, role: PersonRole): Promise<string | null> {
  const key = `${role}:${name}`
  const local = localPortraits.get(key)
  if (local) return Promise.resolve(local)
  const known = cache.get(key)
  if (known) return known
  const loading = fetchPersonPhotoOnce(name, role).then(async (first) => {
    if (first.url) {
      resolved.set(key, first.url)
      return first.url
    }
    if (!first.retryable) return null
    await new Promise<void>((r) => setTimeout(r, 450))
    const second = await fetchPersonPhotoOnce(name, role)
    if (second.url) {
      resolved.set(key, second.url)
      return second.url
    }
    if (second.retryable) cache.delete(key)
    return null
  })
  cache.set(key, loading)
  return loading
}

/** Already-resolved portrait for a name/role, so a re-render can use it before the promise resolves again. */
export function resolvedPersonPhoto(name: string | null | undefined, role: PersonRole): string | null {
  if (!name) return null
  return resolved.get(`${role}:${name}`) ?? null
}

/** Waits for portraits to settle, with a bounded timeout, so export can avoid initials for a slow photo. */
export async function waitForPersonPhotos(
  entries: { name: string | null | undefined; role: PersonRole }[],
  timeoutMs = 4000,
): Promise<void> {
  const pending = entries
    .filter((entry): entry is { name: string; role: PersonRole } => typeof entry.name === 'string' && entry.name.length > 0)
    .map((entry) => personPhoto(entry.name, entry.role))
  if (pending.length === 0) return
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      Promise.allSettled(pending),
      new Promise<void>((resolve) => { timer = setTimeout(resolve, timeoutMs) }),
    ])
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

export function usePersonPhoto(name: string | null | undefined, role: PersonRole): string | null {
  const [url, setUrl] = useState<string | null>(() => resolvedPersonPhoto(name, role))
  useEffect(() => {
    if (!name) {
      setUrl(null)
      return
    }
    const cached = resolvedPersonPhoto(name, role)
    setUrl(cached)
    if (cached) return
    let live = true
    void personPhoto(name, role).then((value) => {
      if (live) setUrl(value)
    })
    return () => { live = false }
  }, [name, role])
  return url
}
