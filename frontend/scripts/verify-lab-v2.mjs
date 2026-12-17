import { chromium } from 'playwright'

const BASE = process.env.LAB_BASE || 'http://127.0.0.1:3113'
const CARDS = [
  '01-intro', '02-toplam', '03-ilk-son', '04-tam-puan', '05-ritim', '06-incelemeler',
  '07-cumlen', '08-oyuncu', '09-zendaya', '10-you-can-see-everything', '11-kulup', '12-paylas',
]
const VIEWS = [
  ['iphone-se', 375, 667],
  ['iphone-land', 667, 375],
  ['promax-land', 956, 440],
  ['desktop-1440', 1440, 900],
  ['desktop', 1920, 1080],
]

function overflow(page) {
  return page.evaluate(() => {
    const root = document.documentElement
    const card = document.querySelector('[data-card]')
    const hits = []
    if (card) {
      const bounds = card.getBoundingClientRect()
      for (const node of card.querySelectorAll('p, h2, button, footer, blockquote')) {
        const rect = node.getBoundingClientRect()
        if (rect.width < 2 || rect.height < 2) continue
        if (rect.right > bounds.right + 2 || rect.left < bounds.left - 2 || rect.bottom > bounds.bottom + 2) {
          hits.push((node.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60))
        }
      }
    }
    return { pageOverflow: root.scrollWidth > root.clientWidth + 1, hits: hits.slice(0, 4) }
  })
}

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()
const failures = []

for (const [name, width, height] of VIEWS) {
  await page.setViewportSize({ width, height })
  for (const card of (name.startsWith('desktop') || name.includes('land') ? CARDS : ['02-toplam', '03-ilk-son'])) {
    await page.goto(`${BASE}/lab?solo=1&card=${card}&motion=off`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('[data-settled="true"]')
    const result = await overflow(page)
    const cols = await page.evaluate(() => getComputedStyle(document.querySelector('.slab-body')).gridTemplateColumns)
    const landscape = width > height && width >= 560
    const wide = cols.split(' ').filter(Boolean).length > 1
    if (result.pageOverflow || result.hits.length || (landscape && !wide)) {
      failures.push({ name, card, wide, ...result })
    }
  }
  if (name === 'desktop' || name === 'desktop-1440' || name === 'iphone-land') {
    await page.screenshot({ path: `/opt/cursor/artifacts/lab-v2-${name}.png` })
  }
}

await page.setViewportSize({ width: 393, height: 852 })
for (const card of CARDS) {
  await page.goto(`${BASE}/lab?solo=1&card=${card}&layout=stack&motion=off`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-settled="true"]')
  const info = await page.evaluate(() => {
    const pair = document.querySelector('.slab-pair, .slab-qrow, .slab-row, .slab-row3, .slab-caps')
    const direction = pair ? getComputedStyle(pair).flexDirection || getComputedStyle(pair).display : ''
    const card = document.querySelector('.slab-card')
    const hits = []
    if (card) {
      const bounds = card.getBoundingClientRect()
      for (const node of card.querySelectorAll('p, h2, button, footer')) {
        const rect = node.getBoundingClientRect()
        if (rect.width < 2) continue
        if (rect.right > bounds.right + 2 || rect.bottom > bounds.bottom + 2) {
          hits.push((node.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50))
        }
      }
    }
    return { direction, display: pair ? getComputedStyle(pair).display : '', hits }
  })
  const brokenRow = info.display === 'flex' && info.direction === 'row'
  if (brokenRow || info.hits.length) failures.push({ stack: card, ...info })
}
await page.screenshot({ path: '/opt/cursor/artifacts/lab-v2-stack.png' })

await browser.close()
console.log(JSON.stringify({ failures }, null, 2))
if (failures.length) process.exitCode = 1
