#!/usr/bin/env node
/**
 * Drive mapped MoviesWrapped features and save proof.
 *
 *   node .cursor/skills/verify-movieswrapped/scripts/verify.mjs doctor
 *   node .cursor/skills/verify-movieswrapped/scripts/verify.mjs seo
 *   node .cursor/skills/verify-movieswrapped/scripts/verify.mjs smoke
 *   node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive join-waitlist
 *   node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive wrapped-story
 *   node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive share-card
 *   node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive backend-health
 *   node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive seo-gate
 */
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '../../../..');
const FRONTEND = path.join(ROOT, 'frontend');
const FRONTEND_PORT = process.env.VERIFY_FRONTEND_PORT || '3110';
const BACKEND_PORT = process.env.VERIFY_BACKEND_PORT || '8010';
const FRONTEND_URL = process.env.VERIFY_FRONTEND_URL || `http://127.0.0.1:${FRONTEND_PORT}`;
const BACKEND_URL = process.env.VERIFY_BACKEND_URL || `http://127.0.0.1:${BACKEND_PORT}`;
const EVIDENCE_DIR = process.env.VERIFY_EVIDENCE_DIR
  || '/tmp/verify-movieswrapped-evidence';

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function writeJson(file, value) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function run(command, args, opts = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    cwd: opts.cwd || ROOT,
    env: { ...process.env, ...(opts.env || {}) },
    stdio: opts.stdio || 'pipe',
  });
  return result;
}

function fail(message, extra) {
  console.error(`VERIFY FAIL: ${message}`);
  if (extra) console.error(extra);
  process.exit(1);
}

async function fetchText(url) {
  const response = await fetch(url);
  const text = await response.text();
  return { status: response.status, text, headers: Object.fromEntries(response.headers) };
}

function loadPlaywright() {
  const require = createRequire(path.join(FRONTEND, 'package.json'));
  try {
    return require('@playwright/test');
  } catch (error) {
    fail('Playwright is not installed. Run: cd frontend && npm ci && npx playwright install chromium', String(error));
  }
}

async function withPage(runId, feature, fn) {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    locale: 'en-US',
  });
  const page = await context.newPage();
  // next dev does not serve the Netlify /api/poster-proxy function. Forward to
  // the verification backend, which already implements GET /poster-proxy.
  await page.route('**/api/poster-proxy**', async (route) => {
    const incoming = new URL(route.request().url());
    const target = `${BACKEND_URL}/poster-proxy${incoming.search}`;
    try {
      const response = await fetch(target);
      const body = Buffer.from(await response.arrayBuffer());
      await route.fulfill({
        status: response.status,
        headers: {
          'content-type': response.headers.get('content-type') || 'image/jpeg',
          'access-control-allow-origin': '*',
        },
        body,
      });
    } catch (error) {
      await route.fulfill({ status: 502, body: String(error) });
    }
  });
  const outDir = ensureDir(path.join(EVIDENCE_DIR, runId, feature));
  try {
    const result = await fn(page, outDir);
    writeJson(path.join(outDir, 'result.json'), { feature, ok: true, ...result });
    return result;
  } catch (error) {
    const shot = path.join(outDir, 'failure.png');
    await page.screenshot({ path: shot, fullPage: true }).catch(() => undefined);
    writeJson(path.join(outDir, 'result.json'), {
      feature,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  } finally {
    await browser.close();
  }
}

async function waitForImages(page) {
  await page.evaluate(async () => {
    await Promise.all(Array.from(document.images).map(async (image) => {
      if (!image.complete) {
        await new Promise((resolve) => {
          image.addEventListener('load', resolve, { once: true });
          image.addEventListener('error', resolve, { once: true });
        });
      }
    }));
  });
}

async function layoutProof(page) {
  await waitForImages(page);
  return page.evaluate(() => {
    const doc = document.documentElement;
    const overflowX = doc.scrollWidth - doc.clientWidth;
    const images = Array.from(document.images).map((img) => ({
      src: img.currentSrc || img.src,
      complete: img.complete,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
    }));
    const broken = images.filter((img) => img.complete && img.naturalWidth === 0);
    const primary = Array.from(document.querySelectorAll('.mwj-button, .mwj-field'))
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return { text: (el.textContent || el.getAttribute('id') || '').trim().slice(0, 40), height: rect.height, width: rect.width };
      });
    const cramped = primary.filter((btn) => btn.height > 0 && btn.height < 36);
    const clipped = Array.from(document.querySelectorAll('h1, h2, .mwj-display, .slab-username, .slab-h1'))
      .filter((el) => {
        if (!(el instanceof HTMLElement)) return false;
        if (el.classList.contains('sr-only') || el.clientWidth < 8 || el.clientHeight < 8) return false;
        return el.scrollWidth > el.clientWidth + 2;
      })
      .map((el) => ({ text: (el.textContent || '').trim().slice(0, 40), scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }));
    return {
      overflowX,
      clientWidth: doc.clientWidth,
      scrollWidth: doc.scrollWidth,
      imageCount: images.length,
      brokenPosters: broken,
      crampedControls: cramped,
      clippedText: clipped,
    };
  });
}

function assertLayout(proof, label) {
  if (proof.overflowX > 1) {
    fail(`${label}: horizontal overflow ${proof.overflowX}px`, JSON.stringify(proof, null, 2));
  }
  if (proof.brokenPosters.length) {
    fail(`${label}: broken posters`, JSON.stringify(proof.brokenPosters, null, 2));
  }
  if (proof.crampedControls.length) {
    fail(`${label}: cramped join controls under 36px`, JSON.stringify(proof.crampedControls, null, 2));
  }
  if (proof.clippedText.length) {
    fail(`${label}: clipped heading text`, JSON.stringify(proof.clippedText, null, 2));
  }
}

async function driveJoin(runId) {
  return withPage(runId, 'join-waitlist', async (page, outDir) => {
    await page.goto(`${FRONTEND_URL}/join`, { waitUntil: 'networkidle' });
    await page.getByLabel('Letterboxd username').waitFor();
    await page.screenshot({ path: path.join(outDir, '01-username-step.png'), fullPage: true });
    const before = await layoutProof(page);
    assertLayout(before, 'join username step');

    await page.getByLabel('Letterboxd username').fill('semihmutsuz');
    await page.getByRole('button', { name: 'Find my diary' }).click();
    await page.locator('#join-email').waitFor({ timeout: 20000 });
    await page.screenshot({ path: path.join(outDir, '02-email-step.png'), fullPage: true });
    const after = await layoutProof(page);
    assertLayout(after, 'join email step');

    const teaser = await fetchText(`${BACKEND_URL}/api/year-teaser?username=semihmutsuz`);
    fs.writeFileSync(path.join(outDir, 'year-teaser.json'), teaser.text);
    if (teaser.status !== 200 && teaser.status !== 503 && teaser.status !== 404) {
      fail(`year-teaser unexpected HTTP ${teaser.status}`, teaser.text);
    }

    return {
      url: page.url(),
      emailVisible: await page.locator('#join-email').isVisible(),
      teaserStatus: teaser.status,
      layoutBefore: before,
      layoutAfter: after,
    };
  });
}

async function driveWrappedStory(runId) {
  return withPage(runId, 'wrapped-story', async (page, outDir) => {
    await page.addInitScript(() => localStorage.setItem('mw_locale', 'en'));
    await page.goto(`${FRONTEND_URL}/u/semihmutsuz`, { waitUntil: 'networkidle' });
    const player = page.locator('[data-player="true"]');
    await player.waitFor({ timeout: 30000 });
    const status = await player.getAttribute('data-status');
    if (status !== 'ok' && status !== 'partial' && status !== 'tiny') {
      fail(`wrapped story data-status=${status}`);
    }
    await page.screenshot({ path: path.join(outDir, '01-intro.png'), fullPage: true });
    const intro = await layoutProof(page);
    assertLayout(intro, 'wrapped story intro');

    await page.getByRole('button', { name: 'Next story' }).click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(outDir, '02-next-beat.png'), fullPage: true });

    await page.goto(`${FRONTEND_URL}/u/semihmutsuz?beat=share&theme=ink`, { waitUntil: 'networkidle' });
    const shareCard = page.locator('.year-player-stage [data-share-card="true"]');
    await shareCard.waitFor({ timeout: 20000 });
    await page.screenshot({ path: path.join(outDir, '03-share-beat.png'), fullPage: true });
    const share = await layoutProof(page);
    assertLayout(share, 'wrapped story share beat');

    const diary = await fetchText(`${FRONTEND_URL}/year-wrapped/2026/semihmutsuz.json`);
    fs.writeFileSync(path.join(outDir, 'semihmutsuz.json'), diary.text);
    if (diary.status !== 200) fail(`prepared diary HTTP ${diary.status}`);

    return {
      status,
      shareVisible: await shareCard.isVisible(),
      intro,
      share,
    };
  });
}

async function driveShareCard(runId) {
  return withPage(runId, 'share-card', async (page, outDir) => {
    const assets = path.join(FRONTEND, 'tests/share-cards/assets');
    await page.route('**/tmdb-proxy/**', async (route) => {
      const fileName = path.basename(new URL(route.request().url()).pathname);
      const fixturePath = path.join(assets, fileName);
      if (!fs.existsSync(fixturePath)) {
        await route.fulfill({ status: 404, body: 'missing fixture' });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        headers: { 'access-control-allow-origin': '*' },
        body: fs.readFileSync(fixturePath),
      });
    });
    const url = `${FRONTEND_URL}/dev/share-cards?variant=default&orientation=horizontal&fixture=baseline`;
    await page.goto(url, { waitUntil: 'networkidle' });
    const harness = page.locator('#share-card-harness');
    await harness.waitFor();
    const variant = await harness.getAttribute('data-variant');
    if (variant !== 'default') fail(`share harness variant=${variant}`);
    await page.locator('[data-export-root="true"]').waitFor();
    await page.screenshot({ path: path.join(outDir, '01-default-horizontal.png'), fullPage: true });
    const layout = await layoutProof(page);
    assertLayout(layout, 'share card harness');
    return { url, variant, layout };
  });
}

async function driveBackendHealth(runId) {
  const outDir = ensureDir(path.join(EVIDENCE_DIR, runId, 'backend-health'));
  const health = await fetchText(`${BACKEND_URL}/health`);
  const root = await fetchText(`${BACKEND_URL}/`);
  fs.writeFileSync(path.join(outDir, 'health.json'), health.text);
  fs.writeFileSync(path.join(outDir, 'root.json'), root.text);
  if (health.status !== 200 || !health.text.includes('"status":"ok"')) {
    fail(`backend /health HTTP ${health.status}`, health.text);
  }
  if (root.status !== 200 || !root.text.includes('Letterboxd Wrapped')) {
    fail(`backend / HTTP ${root.status}`, root.text);
  }
  writeJson(path.join(outDir, 'result.json'), {
    feature: 'backend-health',
    ok: true,
    healthStatus: health.status,
    rootStatus: root.status,
  });
  return { health: health.text, root: root.text };
}

function driveSeo(runId) {
  const outDir = ensureDir(path.join(EVIDENCE_DIR, runId, 'seo-gate'));
  const builtJoin = path.join(FRONTEND, 'out/join.html');
  if (!fs.existsSync(builtJoin)) {
    const build = run('npm', ['run', 'build'], {
      cwd: FRONTEND,
      env: { NEXT_PUBLIC_API_BASE: process.env.NEXT_PUBLIC_API_BASE || 'https://wrapped-backend.onrender.com' },
    });
    fs.writeFileSync(path.join(outDir, 'build.log'), `${build.stdout || ''}${build.stderr || ''}`);
    if (build.status !== 0) fail('frontend build failed', build.stderr || build.stdout);
  }
  const seo = run('npm', ['run', 'test:seo'], { cwd: FRONTEND });
  fs.writeFileSync(path.join(outDir, 'seo-gate.log'), `${seo.stdout || ''}${seo.stderr || ''}`);
  if (seo.status !== 0) fail('npm run test:seo failed', seo.stderr || seo.stdout);
  writeJson(path.join(outDir, 'result.json'), { feature: 'seo-gate', ok: true, exitCode: seo.status });
  process.stdout.write(seo.stdout || '');
  return { exitCode: seo.status };
}

async function smoke(runId) {
  const outDir = ensureDir(path.join(EVIDENCE_DIR, runId, 'smoke'));
  const join = await fetchText(`${FRONTEND_URL}/join`);
  const health = await fetchText(`${BACKEND_URL}/health`);
  const diary = await fetchText(`${FRONTEND_URL}/year-wrapped/2026/semihmutsuz.json`);
  fs.writeFileSync(path.join(outDir, 'join.html'), join.text);
  fs.writeFileSync(path.join(outDir, 'health.json'), health.text);
  fs.writeFileSync(path.join(outDir, 'diary-head.json'), diary.text.slice(0, 500));
  if (join.status !== 200 || !join.text.includes('Letterboxd')) fail(`/join HTTP ${join.status}`);
  if (health.status !== 200) fail(`/health HTTP ${health.status}`);
  if (diary.status !== 200) fail(`prepared diary HTTP ${diary.status}`);
  writeJson(path.join(outDir, 'result.json'), {
    feature: 'smoke',
    ok: true,
    join: join.status,
    health: health.status,
    diary: diary.status,
  });
  return { join: join.status, health: health.status, diary: diary.status };
}

function doctor() {
  const result = run('bash', [path.join(SCRIPT_DIR, 'doctor.sh')], { stdio: 'inherit' });
  process.exit(result.status ?? 1);
}

const [, , command, feature] = process.argv;
const runId = process.env.VERIFY_RUN_ID || stamp();
ensureDir(path.join(EVIDENCE_DIR, runId));
writeJson(path.join(EVIDENCE_DIR, runId, 'run.json'), {
  runId,
  command,
  feature: feature || null,
  frontend: FRONTEND_URL,
  backend: BACKEND_URL,
  evidence: EVIDENCE_DIR,
});

try {
  if (command === 'doctor') doctor();
  else if (command === 'seo' || (command === 'drive' && feature === 'seo-gate')) {
    const result = driveSeo(runId);
    console.log(JSON.stringify({ ok: true, runId, evidence: path.join(EVIDENCE_DIR, runId), result }, null, 2));
  } else if (command === 'smoke') {
    const result = await smoke(runId);
    console.log(JSON.stringify({ ok: true, runId, evidence: path.join(EVIDENCE_DIR, runId), result }, null, 2));
  } else if (command === 'drive' && feature === 'join-waitlist') {
    const result = await driveJoin(runId);
    console.log(JSON.stringify({ ok: true, runId, evidence: path.join(EVIDENCE_DIR, runId), result }, null, 2));
  } else if (command === 'drive' && feature === 'wrapped-story') {
    const result = await driveWrappedStory(runId);
    console.log(JSON.stringify({ ok: true, runId, evidence: path.join(EVIDENCE_DIR, runId), result }, null, 2));
  } else if (command === 'drive' && feature === 'share-card') {
    const result = await driveShareCard(runId);
    console.log(JSON.stringify({ ok: true, runId, evidence: path.join(EVIDENCE_DIR, runId), result }, null, 2));
  } else if (command === 'drive' && feature === 'backend-health') {
    const result = await driveBackendHealth(runId);
    console.log(JSON.stringify({ ok: true, runId, evidence: path.join(EVIDENCE_DIR, runId), result }, null, 2));
  } else {
    fail('usage: verify.mjs doctor | seo | smoke | drive <join-waitlist|wrapped-story|share-card|backend-health|seo-gate>');
  }
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
