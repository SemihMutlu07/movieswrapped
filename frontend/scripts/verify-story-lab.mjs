import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const sharp = require('sharp')

const PORT = 3108
const BASE = `http://127.0.0.1:${PORT}`
const OUT = '/tmp/story-lab'
const CARDS = [
  '01-intro', '02-toplam', '03-ilk-son', '04-tam-puan', '05-ritim', '06-incelemeler',
  '07-cumlen', '08-oyuncu', '09-zendaya', '10-you-can-see-everything', '11-kulup', '12-paylas',
]
const VIEWPORTS = [
  ['iphone-se', 375, 667],
  ['iphone-16', 393, 852],
  ['iphone-17', 402, 874],
  ['iphone-promax', 440, 956],
  ['iphone-promax-land', 956, 440],
  ['galaxy-s24', 360, 780],
  ['galaxy-s25', 360, 780],
  ['galaxy-s25-ultra', 384, 832],
  ['flip7-cover', 348, 316],
  ['flip7-main', 360, 840],
  ['fold6-cover', 344, 882],
  ['fold6-open', 690, 829],
  ['fold7-cover', 412, 960],
  ['fold7-open', 750, 832],
  ['ipad', 820, 1180],
  ['macbook-air', 1470, 956],
  ['macbook-air-scaled', 1280, 832],
  ['desktop', 1920, 1080],
]

function pngSize(buffer) {
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

async function waitForServer() {
  const deadline = Date.now() + 90_000
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${BASE}/lab`)
      if (response.ok || response.status === 200) return
    } catch {
      // still booting
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error('dev server did not start')
}

async function audit(page) {
  return page.evaluate(() => {
    const root = document.documentElement
    const pageOverflow = root.scrollWidth > root.clientWidth + 1
    const card = document.querySelector('[data-card]')
    const textHits = []
    if (card) {
      const bounds = card.getBoundingClientRect()
      for (const node of card.querySelectorAll('p, h2, button, footer, blockquote, .slab-caps span, .slab-chips span')) {
        const rect = node.getBoundingClientRect()
        if (rect.width < 2 || rect.height < 2) continue
        const clip = rect.left < bounds.left - 1 || rect.right > bounds.right + 1 || rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1
        if (clip) textHits.push((node.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80))
      }
    }
    return {
      pageOverflow,
      scrollWidth: root.scrollWidth,
      clientWidth: root.clientWidth,
      settled: document.querySelector('[data-settled="true"]') != null,
      textHits: textHits.slice(0, 6),
      card: card?.getAttribute('data-card') ?? null,
    }
  })
}

async function contact(files, dest, columns) {
  const images = []
  for (const file of files) {
    const meta = await sharp(file).metadata()
    const width = 180
    const height = Math.max(1, Math.round((meta.height / meta.width) * width))
    images.push({ input: await sharp(file).resize(width, height).png().toBuffer(), width, height })
  }
  const rows = Math.ceil(images.length / columns)
  const cellH = Math.max(...images.map((image) => image.height))
  const sheet = sharp({
    create: { width: columns * 180, height: rows * cellH, channels: 3, background: '#100e0c' },
  })
  const composites = images.map((image, index) => ({
    input: image.input,
    left: (index % columns) * 180,
    top: Math.floor(index / columns) * cellH + Math.round((cellH - image.height) / 2),
  }))
  await sheet.composite(composites).png().toFile(dest)
}

async function main() {
  await mkdir(OUT, { recursive: true })
  const browser = await chromium.launch({ headless: true })
  const page = await browser.newPage()
  const failures = []

  for (const [name, width, height] of VIEWPORTS) {
    await page.setViewportSize({ width, height })
    for (const card of CARDS) {
      await page.goto(`${BASE}/lab?card=${card}&motion=off`, { waitUntil: 'domcontentloaded' })
      await page.waitForSelector('[data-settled="true"]', { timeout: 15_000 })
      await page.evaluate(async () => {
        await Promise.all([...document.querySelectorAll('img')].map((image) => image.decode().catch(() => undefined)))
      })
      const result = await audit(page)
      const shot = `${OUT}/${name}--${card}.png`
      await page.screenshot({ path: shot })
      if (result.pageOverflow || result.textHits.length || result.card !== card) {
        failures.push({ name, card, ...result })
        console.log('FAIL', name, card, JSON.stringify(result))
      }
    }
  }

  await page.setViewportSize({ width: 393, height: 852 })
  await page.goto(`${BASE}/lab?card=02-toplam&motion=soft`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.slab-body')
  const animating = await page.evaluate(() => getComputedStyle(document.querySelector('.slab-body')).animationName)
  await page.waitForSelector('[data-settled="true"]')
  const counted = await page.locator('.slab-huge').first().innerText()

  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 393, height: 852 } })
  const reduced = await context.newPage()
  await reduced.goto(`${BASE}/lab?card=02-toplam&motion=punch`, { waitUntil: 'domcontentloaded' })
  await reduced.waitForSelector('[data-settled="true"]')
  const reducedAnimation = await reduced.evaluate(() => getComputedStyle(document.querySelector('.slab-body')).animationName)
  await context.close()

  await page.setViewportSize({ width: 1440, height: 900 })
  const shared = 'card=05-ritim&theme=paper&scale=lg&layout=flip&poster=frame&motion=off&device=live'
  await page.goto(`${BASE}/lab?${shared}`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-settled="true"]')
  const before = await page.locator('.slab-app').getAttribute('data-theme')
  const beforeLayout = await page.locator('.slab-app').getAttribute('data-layout')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-settled="true"]')
  const after = await page.locator('.slab-app').getAttribute('data-theme')
  const afterLayout = await page.locator('.slab-app').getAttribute('data-layout')

  await page.goto(`${BASE}/lab?card=01-intro&motion=off`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-settled="true"]')
  const downloadPromise = page.waitForEvent('download')
  await page.locator('[data-export="story"]:visible').click()
  const download = await downloadPromise
  const downloadPath = `${OUT}/export-story.png`
  await download.saveAs(downloadPath)
  const storyPng = pngSize(await sharp(downloadPath).toBuffer())
  const fourPromise = page.waitForEvent('download')
  await page.locator('[data-export="four"]:visible').click()
  await (await fourPromise).saveAs(`${OUT}/export-four.png`)
  const fourPng = pngSize(await sharp(`${OUT}/export-four.png`).toBuffer())
  const ogPromise = page.waitForEvent('download')
  await page.locator('[data-export="og"]:visible').click()
  await (await ogPromise).saveAs(`${OUT}/export-og.png`)
  const ogPng = pngSize(await sharp(`${OUT}/export-og.png`).toBuffer())
  const exportStatus = await page.evaluate(() => document.body.dataset.exportStatus)

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${BASE}/lab?card=04-tam-puan&compare=1&motion=off&btheme=flame&bmotion=off`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-settled="true"]')
  await page.screenshot({ path: `${OUT}/compare-desktop.png` })
  await page.screenshot({ path: '/opt/cursor/artifacts/lab-compare-desktop.png' })

  await contact(CARDS.map((card) => `${OUT}/iphone-16--${card}.png`), '/opt/cursor/artifacts/lab-iphone-16-sheet.png', 4)
  await contact(CARDS.map((card) => `${OUT}/fold6-cover--${card}.png`), '/opt/cursor/artifacts/lab-fold-cover-sheet.png', 4)
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto(`${BASE}/lab?card=01-intro&motion=off`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-settled="true"]')
  await page.screenshot({ path: '/opt/cursor/artifacts/lab-desktop-intro.png' })
  await page.setViewportSize({ width: 344, height: 882 })
  await page.goto(`${BASE}/lab?card=06-incelemeler&motion=off`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-settled="true"]')
  await page.screenshot({ path: '/opt/cursor/artifacts/lab-fold-reviews.png' })

  await browser.close()
  const report = {
    failures,
    animation: { animating, counted, reducedAnimation },
    url: { before, beforeLayout, after, afterLayout },
    export: { exportStatus, storyPng, fourPng, ogPng },
  }
  await writeFile(`${OUT}/report.json`, JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
  if (failures.length || before !== after || storyPng.width !== 1080 || fourPng.width !== 1080 || ogPng.width !== 1200) {
    process.exitCode = 1
  }
}

const server = spawn('npx', ['next', 'dev', '--hostname', '127.0.0.1', '--port', String(PORT)], {
  cwd: new URL('..', import.meta.url).pathname,
  env: { ...process.env, NEXT_PUBLIC_API_BASE: 'https://wrapped-backend.onrender.com' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
server.stdout.on('data', (chunk) => process.stdout.write(chunk))
server.stderr.on('data', (chunk) => process.stderr.write(chunk))

try {
  await waitForServer()
  await main()
} finally {
  server.kill('SIGTERM')
}
