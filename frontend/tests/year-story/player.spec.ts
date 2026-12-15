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
      if (beat !== 'share') {
        await page.waitForTimeout(450)
        const gap = await page.evaluate((cardBeat) => {
          const card = document.querySelector(`.year-player-stage .slab-card[data-card="${cardBeat}"]`)
          if (!(card instanceof HTMLElement)) return null
          const box = card.getBoundingClientRect()
          const top = box.top + 64
          const bottom = box.bottom - 56
          const spans: [number, number][] = []
          card.querySelectorAll('.slab-poster, .slab-h1, .slab-huge, .slab-kicker, .slab-copy, .slab-row3, .slab-chart, .slab-meter, .slab-username, .slab-suffix, .slab-lead').forEach((node) => {
            if (!(node instanceof HTMLElement)) return
            const rect = node.getBoundingClientRect()
            if (rect.height < 2 || rect.width < 2 || rect.bottom < top || rect.top > bottom) return
            spans.push([Math.max(rect.top, top), Math.min(rect.bottom, bottom)])
          })
          spans.sort((a, b) => a[0] - b[0])
          const merged: [number, number][] = []
          for (const span of spans) {
            const last = merged[merged.length - 1]
            if (!last || span[0] > last[1] + 4) merged.push([span[0], span[1]])
            else last[1] = Math.max(last[1], span[1])
          }
          let cursor = top
          let max = 0
          for (const [start, end] of merged) {
            max = Math.max(max, start - cursor)
            cursor = Math.max(cursor, end)
          }
          max = Math.max(max, bottom - cursor)
          const height = bottom - top
          return { max, height, ratio: height > 0 ? max / height : 0 }
        }, beat)
        expect(gap && gap.ratio < 0.3, `${beat} gap ${JSON.stringify(gap)}`).toBeTruthy()
        const posters = await page.evaluate((cardBeat) => {
          const card = document.querySelector(`.year-player-stage .slab-card[data-card="${cardBeat}"]`)
          if (!(card instanceof HTMLElement)) return null
          const headings = [...card.querySelectorAll('.slab-h1, .slab-huge, .slab-username')].map((node) => {
            const rect = node.getBoundingClientRect()
            return { top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left, text: (node.textContent || '').trim().slice(0, 40) }
          })
          const boxes = [...card.querySelectorAll('.slab-poster')].map((node) => {
            const rect = node.getBoundingClientRect()
            return {
              w: rect.width,
              h: rect.height,
              top: rect.top,
              right: rect.right,
              bottom: rect.bottom,
              left: rect.left,
              src: node.getAttribute('src') || '',
            }
          })
          const mini = cardBeat === '16-tekrar'
            ? [...card.querySelectorAll('.slab-mini .slab-poster')].map((node) => {
              const rect = node.getBoundingClientRect()
              return { w: rect.width, h: rect.height }
            })
            : []
          return { boxes, headings, mini, viewport: window.innerHeight }
        }, beat)
        expect(posters, beat).toBeTruthy()
        const srcs = posters!.boxes.map((poster) => poster.src).filter(Boolean)
        expect(new Set(srcs).size, `${beat} repeated poster`).toBe(srcs.length)
        for (const poster of posters!.boxes) {
          const ratio = poster.h > 0 ? poster.w / poster.h : 0
          expect(ratio, `${beat} poster ${Math.round(poster.w)}x${Math.round(poster.h)}`).toBeGreaterThan(0.62)
          expect(ratio).toBeLessThan(0.72)
          expect(poster.bottom, `${beat} poster past viewport`).toBeLessThanOrEqual(posters!.viewport + 1)
          for (const heading of posters!.headings) {
            const hits = poster.left < heading.right - 1 && poster.right > heading.left + 1 && poster.top < heading.bottom - 1 && poster.bottom > heading.top + 1
            expect(hits, `${beat} poster covers ${heading.text}`).toBe(false)
          }
        }
        for (const poster of posters!.mini) {
          expect(poster.h).toBeGreaterThanOrEqual(120)
          expect(poster.w).toBeGreaterThanOrEqual(80)
        }
        if (beat === '16-tekrar' && viewport.name === 'phone') {
          const line = await page.locator('.year-player-stage .slab-card[data-card="16-tekrar"] .slab-lead .slab-h1').boundingBox()
          expect(line && line.y + line.height).toBeLessThan(788)
        }
        if (beat === '03-ilk-son') {
          expect(posters!.boxes.length).toBeGreaterThan(0)
          const dates = await page.locator('.year-player-stage .slab-card[data-card="03-ilk-son"] .slab-date').count()
          expect(dates).toBeGreaterThan(0)
        }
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

  test(`ilk-son posters stay 2:3 ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/dev/story-fixtures?fixture=english-reviews&beat=03-ilk-son')
    await expect(page.locator('.year-player')).toHaveAttribute('data-beat', '03-ilk-son', { timeout: 20_000 })
    await page.waitForTimeout(450)
    const measured = await page.evaluate(() => {
      const card = document.querySelector('.year-player-stage .slab-card[data-card="03-ilk-son"]')
      if (!(card instanceof HTMLElement)) return null
      const posters = [...card.querySelectorAll('.slab-poster')].map((node) => {
        const rect = node.getBoundingClientRect()
        return { w: rect.width, h: rect.height }
      })
      const titles = [...card.querySelectorAll('.slab-tt, .slab-date')].map((node) => {
        const rect = node.getBoundingClientRect()
        return { h: rect.height, text: (node.textContent || '').trim() }
      })
      const box = card.getBoundingClientRect()
      const top = box.top + 64
      const bottom = box.bottom - 56
      const spans: [number, number][] = []
      card.querySelectorAll('.slab-poster, .slab-h1, .slab-kicker, .slab-date, .slab-tt, .slab-stars').forEach((node) => {
        if (!(node instanceof HTMLElement)) return
        const rect = node.getBoundingClientRect()
        if (rect.height < 2 || rect.width < 2 || rect.bottom < top || rect.top > bottom) return
        spans.push([Math.max(rect.top, top), Math.min(rect.bottom, bottom)])
      })
      spans.sort((a, b) => a[0] - b[0])
      const merged: [number, number][] = []
      for (const span of spans) {
        const last = merged[merged.length - 1]
        if (!last || span[0] > last[1] + 4) merged.push([span[0], span[1]])
        else last[1] = Math.max(last[1], span[1])
      }
      let cursor = top
      let max = 0
      for (const [start, end] of merged) {
        max = Math.max(max, start - cursor)
        cursor = Math.max(cursor, end)
      }
      max = Math.max(max, bottom - cursor)
      const height = bottom - top
      return { posters, titles, gap: height > 0 ? max / height : 0 }
    })
    expect(measured && measured.posters.length).toBeGreaterThan(0)
    for (const poster of measured!.posters) {
      const ratio = poster.w / poster.h
      expect(ratio, `${viewport.name} ilk-son ${Math.round(poster.w)}x${Math.round(poster.h)}`).toBeGreaterThan(0.62)
      expect(ratio).toBeLessThan(0.72)
    }
    expect(measured!.titles.filter((title) => title.text.length > 0 && title.h > 8).length).toBeGreaterThan(0)
    expect(measured!.gap, `${viewport.name} ilk-son gap`).toBeLessThan(0.3)
    await shot(page, `${viewport.name}/card-03-ilk-son`)
  })

  test(`edge diaries ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/u/watchthemengo?beat=01-intro')
    await expect(page.locator('[data-player="true"]')).toHaveAttribute('data-status', 'tiny')
    await expect(page.locator('.year-player')).toHaveAttribute('data-beat', '01-intro')
    await page.waitForTimeout(450)
    const oneFilm = await page.evaluate(() => {
      const card = document.querySelector('.year-player-stage .slab-card[data-card="01-intro"]')
      if (!(card instanceof HTMLElement)) return null
      const box = card.getBoundingClientRect()
      const top = box.top + 64
      const bottom = box.bottom - 56
      const spans: [number, number][] = []
      card.querySelectorAll('.slab-poster, .slab-h1, .slab-huge, .slab-kicker, .slab-copy, .slab-username, .slab-suffix').forEach((node) => {
        if (!(node instanceof HTMLElement)) return
        const rect = node.getBoundingClientRect()
        if (rect.height < 2 || rect.width < 2 || rect.bottom < top || rect.top > bottom) return
        spans.push([Math.max(rect.top, top), Math.min(rect.bottom, bottom)])
      })
      spans.sort((a, b) => a[0] - b[0])
      const merged: [number, number][] = []
      for (const span of spans) {
        const last = merged[merged.length - 1]
        if (!last || span[0] > last[1] + 4) merged.push([span[0], span[1]])
        else last[1] = Math.max(last[1], span[1])
      }
      let cursor = top
      let max = 0
      for (const [start, end] of merged) {
        max = Math.max(max, start - cursor)
        cursor = Math.max(cursor, end)
      }
      max = Math.max(max, bottom - cursor)
      const height = bottom - top
      const posters = [...card.querySelectorAll('.slab-poster')].map((node) => {
        const rect = node.getBoundingClientRect()
        return { w: rect.width, h: rect.height, src: node.getAttribute('src') || '' }
      })
      return { ratio: height > 0 ? max / height : 0, posters, cardH: box.height }
    })
    expect(oneFilm && oneFilm.ratio < 0.3, `${viewport.name} one-film gap ${JSON.stringify(oneFilm)}`).toBeTruthy()
    expect(oneFilm!.posters.length).toBe(1)
    const solo = oneFilm!.posters[0]
    expect(solo.w / solo.h).toBeGreaterThan(0.62)
    expect(solo.w / solo.h).toBeLessThan(0.72)
    expect(solo.h).toBeGreaterThan(oneFilm!.cardH * 0.5)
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
