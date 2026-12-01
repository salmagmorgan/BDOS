// Draws the BDOS app icon and renders every size the web app manifest, iPhone/iPad home screens
// and desktop browsers ask for. Run after changing the design:
//
//   node scripts/icons/make-icons.mjs
//
// Output goes to public/icons/ (served at /icons/…) and public/favicon.svg.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const OUT = path.resolve(import.meta.dirname, '../../public');

// One drawing, three framings: rounded tile (browsers, desktop), full-bleed square (iOS and Android
// add their own rounding / mask), and bars only (tiny favicon where letters would blur).
function svg({ rounded = true, bleed = false, text = true, size = 512 } = {}) {
  const scale = bleed ? 0.86 : 1;                 // keep the artwork inside the maskable safe zone
  const t = (512 - 512 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#262A6B"/>
      <stop offset="0.55" stop-color="#141833"/>
      <stop offset="1" stop-color="#0A0D18"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.82" cy="0.12" r="0.75">
      <stop offset="0" stop-color="#8B87E0" stop-opacity="0.45"/>
      <stop offset="1" stop-color="#8B87E0" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bar" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stop-color="#6C68D6"/>
      <stop offset="1" stop-color="#B1A7DA"/>
    </linearGradient>
    <linearGradient id="red" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stop-color="#C81E23"/>
      <stop offset="1" stop-color="#F2565A"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="url(#bg)"/>
  <rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="url(#glow)"/>
  <g transform="translate(${t} ${t}) scale(${scale})">
    ${text ? `
    <rect x="118" y="214" width="66" height="112" rx="14" fill="url(#bar)" opacity="0.75"/>
    <rect x="223" y="160" width="66" height="166" rx="14" fill="url(#bar)" opacity="0.9"/>
    <rect x="328" y="96" width="66" height="230" rx="14" fill="url(#red)"/>
    <path d="M110 196 L236 128 L300 156 L392 72" fill="none" stroke="#FFFFFF" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>
    <path d="M354 66 L398 66 L398 110" fill="none" stroke="#FFFFFF" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>
    <text x="256" y="438" text-anchor="middle" font-family="'Helvetica Neue', Arial, 'DejaVu Sans', sans-serif" font-size="104" font-weight="800" letter-spacing="10" fill="#FFFFFF">BDOS</text>
    ` : `
    <rect x="96" y="250" width="88" height="170" rx="18" fill="url(#bar)" opacity="0.8"/>
    <rect x="212" y="170" width="88" height="250" rx="18" fill="url(#bar)"/>
    <rect x="328" y="80" width="88" height="340" rx="18" fill="url(#red)"/>
    `}
  </g>
</svg>`;
}

const targets = [
  { file: 'icons/icon-512.png', size: 512, opts: { rounded: true } },
  { file: 'icons/icon-192.png', size: 192, opts: { rounded: true } },
  { file: 'icons/maskable-512.png', size: 512, opts: { rounded: false, bleed: true } },
  { file: 'icons/maskable-192.png', size: 192, opts: { rounded: false, bleed: true } },
  { file: 'icons/apple-touch-icon.png', size: 180, opts: { rounded: false } },
  { file: 'icons/favicon-32.png', size: 32, opts: { rounded: true, text: false } },
  { file: 'icons/favicon-16.png', size: 16, opts: { rounded: true, text: false } },
];

fs.mkdirSync(path.join(OUT, 'icons'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'favicon.svg'), svg({ rounded: true, text: false }));
fs.writeFileSync(path.join(OUT, 'icons/icon.svg'), svg({ rounded: true }));

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const { file, size, opts } of targets) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg({ ...opts, size })}</body></html>`);
  await page.locator('svg').screenshot({ path: path.join(OUT, file), omitBackground: !opts.rounded ? false : true });
  console.log('wrote', file);
}
await browser.close();
