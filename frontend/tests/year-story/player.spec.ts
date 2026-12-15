import fs from 'node:fs'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

const ARTIFACTS = '/opt/cursor/artifacts/year-story-player'
const POSTER = path.resolve('tests/year-story/poster.png')
const THEMES = ['ink', 'flame', 'paper', 'cobalt', 'pink'] as const

async function stubPosters(page: Page) {
  const body = fs.readFileSync(POSTER)
  const fulfill = async (route: import('@playwright/test').Route) => {
    await route.fulfill({ status: 200, contentType: 'image/png', body })
  }
  await page.route('**://a.ltrbxd.com/**', fulfill)
  await page.route('**://image.tmdb.org/**', fulfill)
  await page.route('**/poster-proxy**', fulfill)
  await page.route('**/tmdb-proxy/**', fulfill)
}

async function shot(page: Page, name: string) {
  await page.waitForTimeout(900)
  const file = path.join(ARTIFACTS, `${name}.png`)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  await page.screenshot({ path: file })
  return file
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mw_locale', 'tr'))
  await stubPosters(page)
})

async function textIsUncovered(page: Page) {
  return page.evaluate(() => {
    const stage = document.querySelector('.year-player-stage')
    const title = stage?.querySelector('.slab-username, .slab-h1, .slab-huge, .share-count')
    if (!stage || !title) return { ok: false, reason: 'missing' }
    const rect = title.getBoundingClientRect()
    const stack = document.elementsFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
    const top = stack[0]
    const covered = Boolean(top?.closest('.year-share-export'))
    const textInStack = stack.some((el) => el === title || title.contains(el))
    const name = stage.querySelector('.slab-username')
    const broken = name instanceof HTMLElement && name.scrollWidth > name.clientWidth + 2
    return {
      ok: rect.width > 8 && rect.height > 8 && !covered && textInStack && !broken,
      covered,
      textInStack,
      broken,
      text: title.textContent,
    }
  })
}

for (const viewport of [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 900 },
] as const) {
  test(`semihmutsuz story and share themes ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/u/semihmutsuz')
    const player = page.locator('[data-player="true"]')
    await expect(player).toBeVisible()
    await expect(player).toHaveAttribute('data-status', 'ok')
    const stage = page.locator('.year-player-stage')
    const box = await stage.boundingBox()
    expect(box).toBeTruthy()
    if (viewport.name === 'desktop') {
      const ratio = box!.height / box!.width
      expect(ratio).toBeGreaterThan(1.7)
      expect(ratio).toBeLessThan(1.9)
      expect(box!.width).toBeLessThan(600)
      expect(box!.x).toBeGreaterThan(200)
    } else {
      expect(box!.width).toBeGreaterThan(370)
      expect(box!.height).toBeGreaterThan(800)
    }
    await shot(page, `${viewport.name}/intro`)
    const seenBeats = new Set<string>()
    for (let step = 0; step < 24; step += 1) {
      const beat = await page.locator('.year-player').getAttribute('data-beat')
      if (!beat || seenBeats.has(beat)) break
      seenBeats.add(beat)
      if (viewport.name === 'phone') {
        const clear = await textIsUncovered(page)
        expect(clear.ok, `${beat} ${JSON.stringify(clear)}`).toBe(true)
      }
      await shot(page, `${viewport.name}/card-${beat}`)
      if (beat === 'share') break
      await page.keyboard.press('ArrowRight')
      await page.waitForTimeout(200)
    }
    expect(seenBeats.size).toBeGreaterThan(4)
    if (viewport.name === 'phone') {
      const stageBox = await page.locator('.year-player-stage').boundingBox()
      const uiBox = await page.locator('.year-share-ui').boundingBox()
      expect(stageBox && uiBox && uiBox.y >= stageBox.y + stageBox.height - 2).toBeTruthy()
      const lang = await page.locator('[data-testid="story-language-switch"]').boundingBox()
      expect(lang && uiBox && lang.y >= uiBox.y - 2).toBeTruthy()
    }
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('.year-player')).not.toHaveAttribute('data-beat', '01-intro')
    await shot(page, `${viewport.name}/next`)
    await page.goto('/u/semihmutsuz?beat=share&theme=ink')
    await expect(page.locator('.year-player')).toHaveAttribute('data-beat', 'share')
    for (const theme of THEMES) {
      await page.goto(`/u/semihmutsuz?beat=share&theme=${theme}`)
      await expect(page.locator('[data-share-theme]').first()).toHaveAttribute('data-share-theme', theme)
      await expect(page.locator('.year-player [data-share-card="true"] img').first()).toBeVisible()
      await shot(page, `${viewport.name}/share-${theme}`)
    }
    await page.goto('/u/semihmutsuz?beat=02-toplam')
    await shot(page, `${viewport.name}/card-total`)
    await page.goto('/u/semihmutsuz?beat=05-ritim')
    await shot(page, `${viewport.name}/card-rhythm`)
  })

  test(`edge diaries ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/u/watchthemengo')
    await expect(page.locator('[data-player="true"]')).toHaveAttribute('data-status', 'tiny')
    await shot(page, `${viewport.name}/watchthemengo`)
    await page.goto('/u/mertefesenturk')
    await expect(page.locator('[data-player="true"]')).toHaveAttribute('data-status', 'ok')
    await shot(page, `${viewport.name}/mertefesenturk`)
    await page.goto('/u/aa_rrr11')
    await expect(page.locator('[data-player="true"]')).toHaveAttribute('data-status', 'empty_year')
    await shot(page, `${viewport.name}/empty`)
    await page.goto('/year?u=notstored')
    await expect(page.locator('[data-player="true"]')).toHaveAttribute('data-status', 'preparing', { timeout: 15_000 })
    await expect(page.getByText(/hazırlanıyor/i)).toBeVisible()
    await shot(page, `${viewport.name}/preparing`)
  })
}

test('semihmutsuz share png is 1080x1920 for every theme', async ({ page }) => {
  const proxied: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('poster-proxy')) proxied.push(request.url())
  })
  await page.setViewportSize({ width: 390, height: 844 })
  for (const theme of THEMES) {
    await page.goto(`/u/semihmutsuz?beat=share&theme=${theme}`)
    await expect(page.locator('.year-player')).toHaveAttribute('data-beat', 'share')
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'PNG indir' }).click()
    const download = await downloadPromise
    const file = path.join(ARTIFACTS, 'export', `${theme}.png`)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    await download.saveAs(file)
    const bytes = fs.readFileSync(file)
    expect(bytes.length).toBeGreaterThan(1000)
    expect(bytes.readUInt32BE(16)).toBe(1080)
    expect(bytes.readUInt32BE(20)).toBe(1920)
  }
  expect(proxied.some((url) => url.includes('/api/poster-proxy'))).toBe(true)
  expect(proxied.every((url) => !url.includes('onrender.com'))).toBe(true)
})

test('long usernames and the share handle stay inside their boxes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/u/watchthemengo')
  await page.waitForSelector('.slab-username')
  const name = await page.evaluate(() => {
    const node = document.querySelector('.slab-username')
    if (!(node instanceof HTMLElement)) return null
    const style = getComputedStyle(node)
    return {
      text: node.textContent || '',
      family: style.fontFamily,
      stretch: style.fontStretch,
      scroll: node.scrollWidth,
      client: node.clientWidth,
    }
  })
  expect(name?.text.length).toBeGreaterThanOrEqual(13)
  expect(name?.family.toLowerCase()).toContain('archivo')
  expect(name?.stretch).toBe('72%')
  expect(name!.scroll).toBeLessThanOrEqual(name!.client + 1)

  await page.goto('/u/semihmutsuz?beat=share&theme=ink')
  await expect(page.locator('.year-player')).toHaveAttribute('data-beat', 'share')
  const handle = await page.evaluate(() => {
    const node = document.querySelector('.share-name')
    if (!(node instanceof HTMLElement)) return null
    const text = node.textContent || ''
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
    const first = walker.nextNode()
    const range = document.createRange()
    range.setStart(first!, 0)
    range.setEnd(first!, 1)
    const at = range.getBoundingClientRect()
    const second = walker.nextNode()
    range.setStart(second!, 0)
    range.setEnd(second!, 1)
    const letter = range.getBoundingClientRect()
    return {
      text,
      scroll: node.scrollWidth,
      client: node.clientWidth,
      gap: letter.left - at.right,
    }
  })
  expect(handle?.text.startsWith('@')).toBe(true)
  expect(handle!.scroll).toBeLessThanOrEqual(handle!.client + 1)
  expect(handle!.gap).toBeGreaterThanOrEqual(0)
})

test('english copy follows the language toggle', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/u/semihmutsuz?lang=en')
  await expect(page.locator('.year-player')).toHaveAttribute('lang', 'en')
  await expect(page.getByText(/different films|logs, counted/i).first()).toBeVisible()
  await shot(page, 'phone/en-intro')
  await page.goto('/u/semihmutsuz?beat=share&theme=paper&lang=en')
  await expect(page.getByRole('button', { name: 'Share image' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Download PNG' })).toBeVisible()
  await shot(page, 'phone/en-share')
  await page.setViewportSize({ width: 1440, height: 900 })
  await shot(page, 'desktop/en-share')
})
