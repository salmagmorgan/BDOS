// Draws the BDOS app icon and renders every size the web app manifest, iPhone/iPad home screens
// and desktop browsers ask for. Run after changing the design:
//
//   node scripts/icons/make-icons.mjs <design>
//
// Output goes to public/icons/ (served at /icons/…) and public/favicon.svg.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const OUT = path.resolve(import.meta.dirname, '../../public');

import { DESIGNS } from './designs.mjs';

// Which design to render: `node scripts/icons/make-icons.mjs peak` (see designs.mjs).
const name = process.argv[2];
if (!DESIGNS[name]) {
  console.error(`Usage: node scripts/icons/make-icons.mjs <${Object.keys(DESIGNS).join('|')}>`);
  process.exit(1);
}
const svg = ({ rounded = true, bleed = false, text = true, size = 512 } = {}) =>
  DESIGNS[name]({ rounded, bleed, small: !text }).replace('width="512" height="512"', `width="${size}" height="${size}"`);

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
