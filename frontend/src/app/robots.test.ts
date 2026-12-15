import { describe, expect, it } from 'vitest'

import robots from './robots'
import sitemap from './sitemap'

describe('lab route visibility', () => {
  it('asks crawlers not to index the design lab', () => {
    const rules = robots().rules
    const list = Array.isArray(rules) ? rules : [rules]
    for (const rule of list) {
      const disallow = rule.disallow
      const paths = Array.isArray(disallow) ? disallow : disallow ? [disallow] : []
      expect(paths).toContain('/lab')
    }
  })

  it('leaves the lab out of the sitemap', () => {
    expect(sitemap().some((entry) => entry.url.includes('/lab'))).toBe(false)
  })

  it('names the answer-engine crawlers that fetch pages', () => {
    const rules = robots().rules
    const list = Array.isArray(rules) ? rules : [rules]
    const agents = list.flatMap((rule) => {
      const userAgent = rule.userAgent
      return Array.isArray(userAgent) ? userAgent : userAgent ? [userAgent] : []
    })
    expect(agents).toContain('Claude-SearchBot')
    expect(agents).toContain('Perplexity-User')
    expect(agents).toContain('GPTBot')
  })
})
