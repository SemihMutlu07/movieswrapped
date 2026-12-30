'use client'

import { useEffect, useState } from 'react'

import { searchPerson } from '@/lib/api'

export type PersonRole = 'actor' | 'director'

const cache = new Map<string, Promise<string | null>>()
const localPortraits = new Map<string, string>()

/** Register local demo portraits (e.g. /demo/smt-media/...) for offline/mobile preview. */
export function registerLocalPortraits(entries: Record<string, string>): void {
  for (const [key, path] of Object.entries(entries)) {
    if (typeof path === 'string' && path.startsWith('/')) {
      localPortraits.set(key, path)
      cache.set(key, Promise.resolve(path))
    }
  }
}

/** The TMDB 2:3 portrait (h632), or null when TMDB has no photo for this name. */
export function personPhoto(name: string, role: PersonRole): Promise<string | null> {
  const key = `${role}:${name}`
  const local = localPortraits.get(key)
  if (local) return Promise.resolve(local)
  const known = cache.get(key)
  if (known) return known
  const loading = Promise.resolve()
    .then(() => searchPerson(name, role))
    .then((data: unknown) => {
      const url = data && typeof data === 'object' ? (data as { url?: unknown }).url : null
      if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return null
      return url.replace('/w300', '/h632')
    })
    .catch(() => null)
  cache.set(key, loading)
  return loading
}

export function usePersonPhoto(name: string | null | undefined, role: PersonRole): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!name) {
      setUrl(null)
      return
    }
    let live = true
    void personPhoto(name, role).then((value) => {
      if (live) setUrl(value)
    })
    return () => { live = false }
  }, [name, role])
  return url
}
