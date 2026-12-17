import { describe, expect, it } from 'vitest'

import { posterExportSrc } from './posterExport'

describe('posterExportSrc', () => {
  it('asks the same-origin proxy for a Letterboxd poster', () => {
    const src = 'https://a.ltrbxd.com/resized/film-poster/1/2/3/4/5-0-600-0-900-crop.jpg'
    expect(posterExportSrc({ posterUrl: src, posterPath: '/abc.jpg' })).toBe(`/api/poster-proxy?src=${encodeURIComponent(src)}`)
  })

  it('falls through to a TMDB poster on the same proxy', () => {
    const src = posterExportSrc({ posterUrl: null, posterPath: '/abc.jpg' })
    expect(src).toContain('/api/poster-proxy?src=')
    expect(decodeURIComponent(src!.split('src=')[1])).toContain('image.tmdb.org')
  })
})