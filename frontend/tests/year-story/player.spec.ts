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
  const file = path.join(ARTIFACTS, `${name}.png`)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  await page.screenshot({ path: file })
  return file
}

test.beforeEach(async ({ page }) => {
  await stubPosters(page)
})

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
    await expect(page.getByText(/Wrapped hazırlanıyor/i)).toBeVisible()
    await shot(page, `${viewport.name}/preparing`)
  })
}

test('semihmutsuz share png is 1080x1920 for every theme', async ({ page }) => {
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
    expect(bytes.readUInt32BE(16)).toBe(1080)
    expect(bytes.readUInt32BE(20)).toBe(1920)
  }
})
