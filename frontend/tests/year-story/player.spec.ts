import fs from 'node:fs'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

const ARTIFACTS = 'test-results/year-story-player'
const POSTER = path.resolve('tests/year-story/poster.png')
const ACTOR = path.resolve('tests/share-cards/assets/actor.png')

async function stubImages(page: Page) {
  await page.route('**://a.ltrbxd.com/**', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: fs.readFileSync(POSTER) }))
  await page.route('**://image.tmdb.org/**', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: fs.readFileSync(ACTOR) }))
  await page.route('**/api/poster-proxy**', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: fs.readFileSync(POSTER) }))
  await page.route('**/api/tmdb/person/search**', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ found: true, url: 'https://image.tmdb.org/t/p/w300/face.jpg' }),
  }))
}

async function shot(page: Page, name: string) {
  await page.waitForTimeout(700)
  const file = path.join(ARTIFACTS, `${name}.png`)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  await page.screenshot({ path: file })
  return file
}

test.beforeEach(async ({ page }) => {
  await stubImages(page)
})

for (const viewport of [
  { name: 'phone', width: 390, height: 693 },
  { name: 'desktop', width: 1440, height: 900 },
] as const) {
  test(`every beat plays in the new wrap ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/dev/story-fixtures?fixture=compare&lang=tr')
    const player = page.locator('[data-player="true"]')
    await expect(player).toBeVisible()
    const stage = await page.locator('.year-player-stage').boundingBox()
    expect(stage).toBeTruthy()
    if (viewport.name === 'desktop') {
      const ratio = stage!.height / stage!.width
      expect(ratio).toBeGreaterThan(1.7)
      expect(ratio).toBeLessThan(1.9)
      expect(stage!.width).toBeLessThan(600)
    } else {
      expect(stage!.width).toBeGreaterThan(370)
    }
    // No language switch anywhere in the wrap.
    await expect(page.locator('[data-testid="story-language-switch"]')).toHaveCount(0)
    const beats = await page.locator('.year-bars i').count()
    expect(beats).toBeGreaterThan(12)

    const seen: string[] = []
    for (let step = 0; step < beats + 2; step += 1) {
      const beat = await player.getAttribute('data-beat')
      if (!beat || seen.includes(beat)) break
      seen.push(beat)
      // Let the entrance finish: a card still flying in is not an overflow.
      await page.waitForTimeout(1700)
      if (beat === 'share') {
        await expect(page.locator('.year-share-ui button')).toHaveCount(15)
        await expect(page.locator('.year-player [data-share-card="true"]').first()).toBeVisible()
        await expect(page.locator('.year-player-stage')).toContainText('movieswrapped.com')
        await shot(page, `${viewport.name}/share`)
        break
      }
      const audit = await page.evaluate((current) => {
        const card = document.querySelector(`.wr-card[data-card="${current}"]`)
        if (!(card instanceof HTMLElement)) return { ok: false, reason: 'missing card' }
        const column = card.querySelector('.wr-p, .wr-share') as HTMLElement | null
        if (!column || column.scrollHeight > column.clientHeight + 1) return { ok: false, reason: 'column overflow' }
        if (column.scrollWidth > column.clientWidth + 1) return { ok: false, reason: 'column sideways overflow' }
        // Layout boxes, not animated ones: an entrance slide must not look like an overlap.
        const topIn = (node: HTMLElement, stop: HTMLElement) => {
          let y = 0
          let current: HTMLElement | null = node
          while (current && current !== stop) {
            y += current.offsetTop
            current = current.offsetParent as HTMLElement | null
          }
          return y
        }
        const brandNode = card.querySelector('.wr-brand') as HTMLElement | null
        const brandTop = brandNode && column ? topIn(brandNode, column) : null
        const text = [...card.querySelectorAll('.wr-line, .wr-k, .wr-name, .wr-title, .wr-quote, .wr-between, .tt')] as HTMLElement[]
        if (brandTop != null && column) {
          for (const node of text) {
            if (node.offsetHeight < 2) continue
            const bottom = topIn(node, column) + node.offsetHeight
            if (bottom > brandTop + 1) return { ok: false, reason: `text over brand: ${(node.textContent || '').slice(0, 24)}` }
          }
        }
        const posters = [...card.querySelectorAll('img')].map((node) => node.getBoundingClientRect()).filter((rect) => rect.width > 10 && rect.height > 10)
        const sideways = posters.filter((rect) => {
          const ratio = rect.width / rect.height
          const isPoster = card.querySelector('.wr-wall') === null
          return isPoster && (ratio < 0.5 || ratio > 0.8)
        })
        return { ok: sideways.length === 0, reason: `poster ratio ${sideways.length}` }
      }, beat)
      expect(audit.ok, `${beat} ${audit.reason}`).toBe(true)
      await shot(page, `${viewport.name}/beat-${beat}`)
      await page.keyboard.press('ArrowRight')
      await page.waitForTimeout(250)
    }
    expect(seen.length).toBeGreaterThan(12)
    expect(seen.at(-1)).toBe('share')
  })
}

test('a portrait, three title lines and two rows of films fit a short phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  for (const lang of ['en', 'fr', 'id']) {
    await page.goto(`/dev/story-fixtures?fixture=compare&lang=${lang}&beat=08-oyuncu`)
    await expect(page.locator('.wr-who .portrait img')).toBeVisible()
    await page.waitForTimeout(1700)
    const spare = await page.evaluate(() => {
      const films = document.querySelector('.wr-pg')!.getBoundingClientRect().bottom
      return document.querySelector('.wr-brand')!.getBoundingClientRect().top - films
    })
    expect(spare, lang).toBeGreaterThanOrEqual(0)
  }
})

test('hold pauses the parade and the story carries on after', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 693 })
  await page.goto('/dev/story-fixtures?fixture=compare&lang=tr&beat=02-toplam')
  const player = page.locator('[data-player="true"]')
  await expect(player).toHaveAttribute('data-beat', '02-toplam')
  await page.waitForTimeout(900)
  await page.getByRole('button', { name: 'Duraklat' }).click()
  await expect(player).toHaveAttribute('data-paused', 'true')
  const frozen = await page.locator('.wr-hl .huge').textContent()
  await page.waitForTimeout(900)
  expect(await page.locator('.wr-hl .huge').textContent()).toBe(frozen)
  await page.getByRole('button', { name: 'Oynat' }).click()
  await page.waitForTimeout(900)
  expect(Number(await page.locator('.wr-hl .huge').textContent())).toBeGreaterThan(Number(frozen))
  await page.keyboard.press('ArrowRight')
  await expect(player).toHaveAttribute('data-beat', '29-kulup')
})

test('the guess waits for a pick before moving on', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 693 })
  await page.goto('/dev/story-fixtures?fixture=compare&lang=en&beat=18-tahmin')
  const player = page.locator('[data-player="true"]')
  await expect(player).toHaveAttribute('data-beat', '18-tahmin')
  await page.waitForTimeout(2500)
  await expect(player).toHaveAttribute('data-beat', '18-tahmin')
  await page.locator('.wr-option').first().click()
  await expect(page.locator('.wr-verdict')).not.toBeEmpty()
  await expect(player).toHaveAttribute('data-beat', '05-ritim', { timeout: 8000 })
})

test('the club card turns over and the story waits for it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 693 })
  await page.goto('/dev/story-fixtures?fixture=compare&lang=en&beat=29-kulup')
  const card = page.locator('.wr-club')
  await page.waitForTimeout(1500)
  await card.click()
  await expect(card).toHaveAttribute('data-turned', 'true')
  await page.waitForTimeout(9500)
  await expect(page.locator('[data-player="true"]')).toHaveAttribute('data-beat', '29-kulup')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('[data-player="true"]')).toHaveAttribute('data-beat', '23-saat')
})

test('the strip stops at the last film and can be scrolled back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 693 })
  await page.goto('/dev/story-fixtures?fixture=compare&lang=en&beat=03-ilk-son')
  const strip = page.locator('.wr-reel')
  await expect(strip).toHaveAttribute('data-free', 'true', { timeout: 12_000 })
  await expect(page.locator('.wr-now')).toContainText('film 88 of 88')
  await strip.evaluate((node) => { node.scrollLeft = 0 })
  await expect(page.locator('.wr-now')).toContainText('film 1 of 88')
  await expect(page.locator('[data-player="true"]')).toHaveAttribute('data-beat', '03-ilk-son')
})

test('the crowned film goes on the share card, in every design', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 693 })
  await page.goto('/dev/story-fixtures?fixture=compare&lang=en&beat=31-tac')
  await page.waitForTimeout(1200)
  const pick = page.locator('.wr-finals button').nth(2)
  const title = ((await pick.getAttribute('aria-label')) || '').replace('Crown ', '')
  await pick.click()
  await expect(page.locator('[data-player="true"]')).toHaveAttribute('data-beat', 'share', { timeout: 8000 })
  const share = page.locator('.year-player-stage [data-share-card="true"]')
  await expect(share).toContainText(title)
  for (const design of ['Lists', 'Mosaic', 'Club', 'Type']) {
    await page.getByRole('button', { name: design, exact: true }).click()
    await expect(share).toHaveAttribute('data-design', design.toLowerCase())
    await expect(share).toContainText('movieswrapped.com')
  }
})

test('the wrap speaks the device language and the share card stays English', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 693 })
  await page.goto('/dev/story-fixtures?fixture=compare&lang=fr&beat=01-intro')
  await expect(page.locator('.year-player')).toHaveAttribute('data-locale', 'fr')
  await expect(page.locator('.year-player-stage .wr-card')).toContainText('Tout ce que tu as vu')
  await page.goto('/dev/story-fixtures?fixture=compare&lang=fr&beat=share')
  const share = page.locator('.year-player-stage [data-share-card="true"]')
  await expect(share).toContainText('films')
  await expect(share).toContainText('five stars')
  await expect(share).not.toContainText('étoiles')
  await expect(page.getByRole('button', { name: 'Partager l’image' })).toBeVisible()
})

test('the share card exports a 1080x1920 png', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 693 })
  await page.goto('/dev/story-fixtures?fixture=compare&lang=en&beat=share')
  await expect(page.locator('.year-player-stage [data-share-card="true"]')).toBeVisible()
  const download = page.waitForEvent('download', { timeout: 60_000 })
  await page.getByRole('button', { name: 'Download PNG' }).click()
  const file = await download
  const target = path.join(ARTIFACTS, 'share-export.png')
  fs.mkdirSync(path.dirname(target), { recursive: true })
  await file.saveAs(target)
  const bytes = fs.readFileSync(target)
  expect(bytes.readUInt32BE(16)).toBe(1080)
  expect(bytes.readUInt32BE(20)).toBe(1920)
})

test('a story without compare hides the crowd cards', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 693 })
  await page.goto('/dev/story-fixtures?fixture=with-credits&lang=en')
  const player = page.locator('[data-player="true"]')
  await expect(player).toBeVisible()
  const seen = new Set<string>()
  for (let step = 0; step < 24; step += 1) {
    const beat = await player.getAttribute('data-beat')
    if (!beat || seen.has(beat)) break
    seen.add(beat)
    if (beat === 'share') break
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(200)
  }
  for (const card of ['22-yuzde', '24-tek', '27-sevdigin', '28-sevmedigin', '25-ortak']) {
    expect(seen.has(card), card).toBe(false)
  }
  expect(seen.has('08-oyuncu')).toBe(true)
})
