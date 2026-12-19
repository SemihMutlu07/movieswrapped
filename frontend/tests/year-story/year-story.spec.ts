import fs from 'node:fs'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import { cardPresence, type StoryCardId } from '../../src/lib/story-year/cardPlan'
import { STORY_FIXTURES } from '../../src/lib/story-year/fixtures'
import { yearStoryFromPayload } from '../../src/lib/story-year/fromYearPayload'
import { CARD_IDS } from '../../src/lib/story-lab/variant'
import { FILM_TWIN_CARD_ID } from '../../src/lib/story-year/filmTwin'

const CARDS: StoryCardId[] = ['00-durum', ...CARD_IDS.filter((id) => id !== '12-paylas'), FILM_TWIN_CARD_ID, '12-paylas']
const VIEWPORTS = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 900 },
] as const
const ARTIFACTS = '/opt/cursor/artifacts/year-story'
const POSTER = path.resolve('tests/year-story/poster.png')

async function installPosterRoutes(page: Page, tmdbHits: string[]) {
  await page.route('**://a.ltrbxd.com/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: fs.readFileSync(POSTER),
    })
  })
  await page.route('**://image.tmdb.org/**', async (route) => {
    tmdbHits.push(route.request().url())
    await route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: fs.readFileSync(POSTER),
    })
  })
}

async function assertCard(page: Page, card: StoryCardId, presence: string) {
  if (presence === 'hidden') {
    await expect(page.locator('[data-presence="hidden"]')).toHaveAttribute('data-card', card)
    await expect(page.locator('.slab-card')).toHaveCount(0)
    return
  }
  const root = page.locator('.slab-card')
  await expect(root).toBeVisible()
  await expect(root).toHaveAttribute('data-card', card)
  const text = await root.innerText()
  expect(text).not.toMatch(/\bNaN\b|\bundefined\b|\bInfinity\b/)
  expect(text).not.toMatch(/\bnull\b/)
  const broken = await page.evaluate(() => Array.from(document.images)
    .filter((image) => !image.complete || image.naturalWidth === 0)
    .map((image) => image.currentSrc || image.src))
  expect(broken, broken.join('\n')).toEqual([])
  await expect(page.locator('.slab-titlecard')).toHaveCount(0)
  const box = await root.evaluate((element) => ({
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
  }))
  expect(box.scrollWidth, card).toBeLessThanOrEqual(box.clientWidth + 1)
  expect(box.scrollHeight, `${card} ${box.scrollHeight}>${box.clientHeight}`).toBeLessThanOrEqual(box.clientHeight + 1)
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
      const presence = cardPresence(yearStoryFromPayload(fixture.payload))
      for (const card of CARDS) {
        await page.goto(`/dev/story-fixtures?fixture=${fixture.id}&card=${card}`)
        await expect(page.locator('[data-ready="true"]')).toBeVisible()
        await page.evaluate(() => document.fonts.ready)
        await assertCard(page, card, presence[card])
        const file = path.join(ARTIFACTS, fixture.id, viewport.name, `${card}.png`)
        fs.mkdirSync(path.dirname(file), { recursive: true })
        await page.screenshot({ path: file })
      }
      expect(tmdbHits.every((url) => url.includes('image.tmdb.org'))).toBe(true)
    })
  }
}
