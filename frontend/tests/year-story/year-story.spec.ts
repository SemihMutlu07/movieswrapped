import fs from 'node:fs'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import { STORY_FIXTURES } from '../../src/lib/story-year/fixtures'
import { yearStoryFromPayload } from '../../src/lib/story-year/fromYearPayload'
import { WRAP_CARD_IDS, wrapPlan, type WrapCardId } from '../../src/lib/wrap/plan'

const VIEWPORTS = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 900 },
] as const
const ARTIFACTS = 'test-results/year-story'
const POSTER = path.resolve('tests/year-story/poster.png')

async function installPosterRoutes(page: Page, tmdbHits: string[]) {
  await page.route('**://a.ltrbxd.com/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'image/png', body: fs.readFileSync(POSTER) })
  })
  await page.route('**://image.tmdb.org/**', async (route) => {
    tmdbHits.push(route.request().url())
    await route.fulfill({ status: 200, contentType: 'image/png', body: fs.readFileSync(POSTER) })
  })
  await page.route('**/api/tmdb/person/search**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ found: false, message: 'no photo in tests' }),
    })
  })
}

async function assertCard(page: Page, card: WrapCardId, presence: string) {
  if (presence === 'hidden') {
    await expect(page.locator('[data-presence="hidden"]')).toHaveAttribute('data-card', card)
    await expect(page.locator('.wr-card')).toHaveCount(0)
    return
  }
  const root = page.locator('.wr-card')
  await expect(root).toBeVisible()
  await expect(root).toHaveAttribute('data-card', card)
  await expect(root).toHaveAttribute('data-wrap-card', 'true')
  if (card !== '12-paylas') await expect(root).toContainText('movieswrapped.com')
  const text = await root.innerText()
  expect(text).not.toMatch(/\bNaN\b|\bundefined\b|\bInfinity\b/)
  expect(text).not.toMatch(/\bnull\b/)
  const broken = await page.evaluate(() => Array.from(document.images)
    .filter((image) => !image.complete || image.naturalWidth === 0)
    .map((image) => image.currentSrc || image.src))
  expect(broken, broken.join('\n')).toEqual([])
  const box = await root.evaluate((element) => {
    const column = element.querySelector('.wr-p, .wr-ends, .wr-share')
    return {
      columnScroll: column ? column.scrollHeight - column.clientHeight : 0,
      columnWidth: column ? column.scrollWidth - column.clientWidth : 0,
      brand: element.querySelector('.wr-brand')?.getBoundingClientRect().top ?? null,
    }
  })
  expect(box.columnScroll, `${card} overflows its column`).toBeLessThanOrEqual(1)
  expect(box.columnWidth, `${card} overflows sideways`).toBeLessThanOrEqual(1)
  const pageWidth = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }))
  expect(pageWidth.scrollWidth).toBeLessThanOrEqual(pageWidth.clientWidth + 1)
}

for (const fixture of STORY_FIXTURES) {
  for (const viewport of VIEWPORTS) {
    test(`${fixture.id} ${viewport.name}`, async ({ page }) => {
      const tmdbHits: string[] = []
      await installPosterRoutes(page, tmdbHits)
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      const story = yearStoryFromPayload(fixture.payload)
      const plan = new Map(wrapPlan(story).map((item) => [item.id, item.state]))
      const cards = WRAP_CARD_IDS.filter((card) => plan.has(card))
      // One hidden card proves the hidden state renders the same way everywhere.
      const hidden = WRAP_CARD_IDS.find((card) => !plan.has(card))
      for (const card of hidden ? [...cards, hidden] : cards) {
        const presence = plan.get(card) ?? 'hidden'
        await page.goto(`/dev/story-fixtures?fixture=${fixture.id}&card=${card}&lang=tr`)
        await expect(page.locator('[data-ready="true"]')).toBeVisible()
        await page.evaluate(() => document.fonts.ready)
        await assertCard(page, card, presence)
        const file = path.join(ARTIFACTS, fixture.id, viewport.name, `${card}.png`)
        fs.mkdirSync(path.dirname(file), { recursive: true })
        await page.screenshot({ path: file })
      }
      expect(tmdbHits.every((url) => url.includes('image.tmdb.org'))).toBe(true)
    })
  }
}
