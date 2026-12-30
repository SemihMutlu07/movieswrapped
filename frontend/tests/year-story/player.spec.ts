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
        const shareCard = page.locator('.year-player [data-share-card="true"]').first()
        await expect(shareCard).toBeVisible()
        await expect(shareCard).toHaveAttribute('data-design', 'crown')
        await expect(page.locator('.year-player-stage')).toContainText('movieswrapped.com')
        const designTabs = page.locator('.year-share-tabs button')
        expect(await designTabs.count()).toBeGreaterThanOrEqual(3)
        await expect(page.locator('.year-share-tabs button[aria-pressed="true"]')).toHaveText('Crown')
        await expect(page.locator('.year-share-colors [role="group"] button')).toHaveCount(5)
        await expect(page.locator('.year-share-colors button[aria-pressed="true"]')).toHaveAttribute('aria-label', 'Night')
        await expect(page.getByRole('button', { name: 'Share image' })).toBeEnabled()
        await expect(page.getByRole('button', { name: 'Download PNG' })).toBeEnabled()
        await expect(page.getByRole('button', { name: 'Share the story' })).toBeVisible()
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
  await expect(share).toHaveAttribute('data-design', 'crown')
  await expect(share).toContainText(title)
  for (const design of ['Crown', 'Picks', 'Mosaic', 'Calendar', 'Filmstrip']) {
    const tab = page.getByRole('button', { name: design, exact: true })
    await expect(tab).toBeVisible()
    await tab.click()
    await expect(tab).toHaveAttribute('aria-pressed', 'true')
    const id = design.toLowerCase()
    if (id === 'mosaic' || id === 'calendar') {
      const canvas = page.locator(`.year-player-stage .share-design[data-design="${id}"] canvas`)
      await expect(canvas).toBeVisible()
      await expect(page.locator('.year-player-stage [data-share-card="true"]')).toHaveCount(0)
      continue
    }
    await expect(share).toHaveAttribute('data-design', id)
    await expect(share).toContainText('movieswrapped.com')
    if (design === 'Crown') await expect(share).toContainText(title)
    if (design === 'Picks') {
      await expect(share).toContainText('Director')
      await expect(share).toContainText('Actor / Actress')
    }
    if (design === 'Filmstrip') await expect(share.locator('.strip')).toBeVisible()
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
  await expect(page.getByRole('button', { name: 'Sacre', exact: true })).toBeVisible()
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

test('the picks share card keeps both favorites inside the card on a short phone and switches them', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 569 })
  await page.goto('/dev/story-fixtures?fixture=compare&lang=en&beat=share')
  await page.getByRole('button', { name: 'Picks', exact: true }).click()
  const card = page.locator('.year-player-stage [data-share-card="true"]')
  await expect(card).toHaveAttribute('data-design', 'picks')
  await expect(card).toContainText('Director')
  await expect(card).toContainText('Actor / Actress')
  const fit = await card.evaluate((root) => {
    const column = root.querySelector('.picks') as HTMLElement | null
    const url = root.querySelector('.url') as HTMLElement | null
    const people = [...root.querySelectorAll('.pick')] as HTMLElement[]
    if (!column || !url || people.length !== 2) return { ok: false, reason: 'missing picks nodes' }
    if (column.scrollHeight > column.clientHeight + 1) return { ok: false, reason: 'picks column overflow' }
    if (column.scrollWidth > column.clientWidth + 1) return { ok: false, reason: 'picks sideways overflow' }
    const rootBox = root.getBoundingClientRect()
    const urlBox = url.getBoundingClientRect()
    for (const pick of people) {
      const box = pick.getBoundingClientRect()
      if (box.left < rootBox.left - 1 || box.right > rootBox.right + 1) return { ok: false, reason: 'pick outside card' }
      if (box.bottom > urlBox.top + 1) return { ok: false, reason: 'pick overlaps url' }
      if (!pick.querySelector('.pick-name')?.textContent?.trim()) return { ok: false, reason: 'pick has no name' }
    }
    return { ok: true, reason: 'picks fit' }
  })
  expect(fit.ok, fit.reason).toBe(true)
  await page.getByRole('button', { name: 'Favorites' }).click()
  const drawer = page.getByTestId('year-picks-drawer')
  const directors = drawer.getByRole('group', { name: 'Director' })
  const actors = drawer.getByRole('group', { name: 'Actor / Actress' })
  const nextDirector = directors.locator('button[aria-pressed="false"]').first()
  const nextActor = actors.locator('button[aria-pressed="false"]').first()
  const directorName = (await nextDirector.locator('.year-pick-name').textContent())!.trim()
  const actorName = (await nextActor.locator('.year-pick-name').textContent())!.trim()
  await nextDirector.click()
  await expect(directors.locator('button[aria-pressed="true"]')).toContainText(directorName)
  await expect(actors.locator('button[aria-pressed="true"]')).toHaveCount(1)
  await nextActor.click()
  await expect(actors.locator('button[aria-pressed="true"]')).toContainText(actorName)
  for (const target of [card, page.locator('.year-share-export [data-share-card="true"]')]) {
    await expect(target).toContainText(directorName)
    await expect(target).toContainText(actorName)
  }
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
