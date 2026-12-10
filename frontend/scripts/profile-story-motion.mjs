import { chromium } from 'playwright'
import { writeFile } from 'node:fs/promises'

const BASE = process.env.LAB_BASE || 'http://127.0.0.1:3113'
const MOTIONS = ['off', 'css', 'stagger', 'kinetic', 'shuffle', 'depth', 'transit']

async function sample(page) {
  return page.evaluate(async () => {
    const frames = []
    let last = performance.now()
    const start = last
    const longTasks = []
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) longTasks.push(Math.round(entry.duration))
    })
    try { observer.observe({ type: 'longtask', buffered: true }) } catch { /* unsupported */ }
    await new Promise((resolve) => {
      const tick = (now) => {
        frames.push(now - last)
        last = now
        if (now - start < 1400) requestAnimationFrame(tick)
        else resolve()
      }
      requestAnimationFrame(tick)
    })
    observer.disconnect()
    const sorted = [...frames].sort((a, b) => a - b)
    const over = frames.filter((frame) => frame > 32).length
    return {
      frames: frames.length,
      p50: Math.round(sorted[Math.floor(sorted.length * 0.5)] || 0),
      p95: Math.round(sorted[Math.floor(sorted.length * 0.95)] || 0),
      max: Math.round(sorted[sorted.length - 1] || 0),
      over32: over,
      longTasks,
    }
  })
}

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 393, height: 852 } })
const client = await page.context().newCDPSession(page)
await client.send('Emulation.setCPUThrottlingRate', { rate: 4 })
const rows = []
for (const motion of MOTIONS) {
  await page.goto(`${BASE}/lab?solo=1&card=04-tam-puan&motion=${motion}`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.slab-card')
  rows.push({ motion, ...(await sample(page)) })
  console.log(motion, rows[rows.length - 1])
}
await browser.close()
await writeFile('/tmp/story-lab-motion.json', JSON.stringify(rows, null, 2))
console.log('wrote /tmp/story-lab-motion.json')
