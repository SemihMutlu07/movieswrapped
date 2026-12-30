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
        const posters = [...card.querySelectorAll('img')].map((node) => ({ width: node.offsetWidth, height: node.offsetHeight })).filter((box) => box.width > 10 && box.height > 10)
        const sideways = posters.filter((box) => {
          const ratio = box.width / box.height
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
  await expect(player).toHaveAttribute('data-beat', '23-saat')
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

test('the club card is not offered in the story arc', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 693 })
  await page.goto('/dev/story-fixtures?fixture=compare&lang=en&beat=29-kulup')
  const player = page.locator('[data-player="true"]')
  await expect(player).toBeVisible()
  await expect(player).not.toHaveAttribute('data-beat', '29-kulup')
  for (let step = 0; step < 6; step += 1) {
    await expect(player).not.toHaveAttribute('data-beat', '29-kulup')
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(150)
  }
  await expect(page.locator('.wr-club')).toHaveCount(0)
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
  await expect(share).toHaveAttribute('data-design', 'orbs')
  await expect(page.locator('.year-player-stage .orbs-svg')).toBeVisible()
  await expect(share).not.toContainText(title)
  for (const design of ['Orbs', 'Crown', 'Lists', 'Mosaic', 'Type']) {
    const tab = page.getByRole('button', { name: design, exact: true })
    if (await tab.count() === 0) continue
    await tab.click()
    await expect(share).toHaveAttribute('data-design', design.toLowerCase())
    await expect(share).toContainText('movieswrapped.com')
    if (design === 'Crown') await expect(share).toContainText(title)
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
  await expect(page.getByRole('button', { name: 'Orbes', exact: true })).toBeVisible()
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

test('the orbs share card keeps every film clear of the header on a short phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 569 })
  await page.goto('/dev/story-fixtures?fixture=compare&lang=en&beat=share')
  const card = page.locator('.year-player-stage [data-share-card="true"]')
  await expect(card).toHaveAttribute('data-design', 'orbs')
  await expect(page.locator('.year-player-stage .orbs-svg')).toBeVisible()
  const audit = await page.evaluate(() => {
    const root = document.querySelector('.year-player-stage [data-share-card="true"]') as HTMLElement | null
    const svg = root?.querySelector('.orbs-svg') as SVGSVGElement | null
    const head = root?.querySelector('.orbs-head') as HTMLElement | null
    const countNode = root?.querySelector('.orbs-count b')
    if (!root || !svg || !head || !countNode) return { ok: false, reason: 'missing share nodes' }
    const expected = Number((countNode.textContent || '').replace(/[^0-9]/g, ''))
    const svgBox = svg.getBoundingClientRect()
    const headBox = head.getBoundingClientRect()
    const sx = svgBox.width / 320
    const sy = svgBox.height / 569
    const painted = [...svg.querySelectorAll('g > g > circle:first-child')] as SVGCircleElement[]
    const orbs = painted.map((circle) => {
      const x = Number(circle.getAttribute('cx'))
      const y = Number(circle.getAttribute('cy'))
      const r = Number(circle.getAttribute('r'))
      return {
        left: svgBox.left + (x - r) * sx,
        right: svgBox.left + (x + r) * sx,
        top: svgBox.top + (y - r) * sy,
        bottom: svgBox.top + (y + r) * sy,
      }
    })
    if (orbs.length !== expected) return { ok: false, reason: `painted ${orbs.length} of ${expected}` }
    const headerBottom = headBox.bottom
    const band = {
      left: svgBox.left + 12 * sx,
      right: svgBox.left + 308 * sx,
      top: svgBox.top + 162 * sy,
      bottom: svgBox.top + 492 * sy,
    }
    const tol = 0.75
    for (const [index, orb] of orbs.entries()) {
      if (orb.left < band.left - tol || orb.right > band.right + tol) return { ok: false, reason: `orb ${index} outside band x` }
      if (orb.top < band.top - tol || orb.bottom > band.bottom + tol) return { ok: false, reason: `orb ${index} outside band y` }
      if (orb.top < headerBottom - tol) return { ok: false, reason: `orb ${index} under header` }
    }
    return { ok: true, reason: `${orbs.length} orbs clear` }
  })
  expect(audit.ok, audit.reason).toBe(true)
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
