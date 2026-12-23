// Renders the link preview image (1200x630) for each landing language.
//   cd frontend && node ../tools/wrapped-2026/og-landings.mjs
// Uses the installed Chrome. English keeps /assets/og-image-1200x630.png.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const { chromium } = createRequire(resolve('package.json'))('@playwright/test');
const font = (file) => `url(data:font/woff2;base64,${readFileSync(`src/app/fonts/${file}`).toString('base64')}) format('woff2')`;

const COPY = {
  tr: ['tr', '2026 özetin geliyor.', 'Ücretsiz, hayran yapımı'],
  es: ['es', 'Tu 2026, en un resumen.', 'Gratis, hecho por fans'],
  id: ['id', '2026-mu, dirangkum.', 'Gratis, buatan penggemar'],
  'pt-br': ['pt-BR', 'Seu 2026, em uma retrospectiva.', 'Grátis, feito por fãs'],
  'zh-tw': ['zh-Hant-TW', '你的 2026，一份回顧。', '免費的影迷自製版'],
};

const page = ([lang, tagline, note]) => `<!doctype html><html lang="${lang}"><style>
@font-face{font-family:F;src:${font('Figtree-latin.woff2')};font-weight:300 900}
@font-face{font-family:F;src:${font('Figtree-latin-ext.woff2')};font-weight:300 900;unicode-range:U+0100-02FF,U+1E00-1EFF}
@font-face{font-family:F;src:${font('Figtree-latin-italic.woff2')};font-weight:300 900;font-style:italic}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;position:relative;background:#0a080d;color:#fff;font-family:F,"PingFang TC","Noto Sans TC","Noto Sans CJK TC",sans-serif}
.o{position:absolute;border-radius:50%}
.a{width:640px;height:640px;left:690px;top:70px;background:radial-gradient(circle at 38% 18%,#ffb04a 0,#ff6a1c 28%,#e0338f 58%,#6a2cf0 86%,#3a1690 100%)}
.b{width:330px;height:330px;left:1000px;top:-120px;background:radial-gradient(circle at 38% 22%,#ff5fd0 0,#c026d3 34%,#6d28ff 68%,#2a1070 100%)}
.l{position:absolute;left:70px;top:60px;display:flex;align-items:center;gap:20px;font-size:44px;font-weight:800;letter-spacing:-.03em}
h1{position:absolute;left:62px;top:186px;font-size:112px;line-height:.98;font-weight:900;font-style:italic;letter-spacing:-.045em;transform:rotate(-5deg);transform-origin:0 100%}
h1 b{display:block;color:#dcfb4d;font-size:1.2em;font-weight:900}
.t{position:absolute;left:70px;bottom:36px;font-size:34px;font-weight:700}
.n{position:absolute;right:56px;bottom:50px;max-width:420px;text-align:right;font-size:32px;line-height:1.2;font-weight:700}
</style><i class="o a"></i><i class="o b"></i>
<div class="l"><svg width="64" height="64" viewBox="0 0 30 30"><rect width="30" height="30" rx="8" fill="#dcfb4d"/><path d="M6 22V8l5.5 8L15 10l3.5 6L24 8v14" fill="none" stroke="#0a080d" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/></svg>movieswrapped</div>
<h1>LETTERBOXD<br>WRAPPED<b>2026</b></h1><p class="t">${tagline}</p><p class="n">${note}</p></html>`;

const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [slug, copy] of Object.entries(COPY)) {
  await tab.setContent(page(copy));
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: `public/assets/og-landing-${slug}-1200x630.png` });
}
await browser.close();
