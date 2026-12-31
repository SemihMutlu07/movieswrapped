import { afterEach, describe, expect, it, vi } from 'vitest'

import { storyFixture } from '@/lib/story-year/fixtures'
import { yearStoryFromPayload } from '@/lib/story-year/fromYearPayload'

import { ELAPSED_BEATS, beatImageUrls, resetPreloadCache, warmBeatAssets } from './preload'

describe('wrap beat asset preloader', () => {
  afterEach(() => {
    resetPreloadCache()
    vi.unstubAllGlobals()
  })

  it('bounds poster URLs per beat and keeps static beats out of ELAPSED_BEATS', () => {
    const story = yearStoryFromPayload(storyFixture('heavy')!.payload)
    expect(beatImageUrls(story, '01-intro').length).toBeLessThanOrEqual(18)
    expect(beatImageUrls(story, '04-tam-puan').length).toBeLessThanOrEqual(12)
    expect(beatImageUrls(story, 'share')).toContain('/images/scorsese-absolute-cinema.jpg')
    expect(ELAPSED_BEATS.has('01-intro')).toBe(false)
    expect(ELAPSED_BEATS.has('08-oyuncu')).toBe(false)
    expect(ELAPSED_BEATS.has('30-gunler')).toBe(false)
    expect(ELAPSED_BEATS.has('02-toplam')).toBe(true)
    expect(ELAPSED_BEATS.has('21-karakter')).toBe(true)
  })

  it('preloads current + next 2 beats and deduplicates repeated URLs', () => {
    const loaded: string[] = []
    class FakeImage {
      decoding = ''
      complete = false
      naturalWidth = 0
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      set src(value: string) {
        loaded.push(value)
        this.complete = true
        this.naturalWidth = 100
      }
    }
    vi.stubGlobal('Image', FakeImage)

    const story = yearStoryFromPayload(storyFixture('compare')!.payload)
    const beats = ['01-intro', '02-toplam', '04-tam-puan', '14-en-uzun'] as const
    warmBeatAssets(story, beats, 0)
    const firstPass = loaded.length
    expect(firstPass).toBeGreaterThan(0)

    // Calling again on the same index must not recreate Image objects for already warmed URLs.
    warmBeatAssets(story, beats, 0)
    expect(loaded.length).toBe(firstPass)
  })
})
