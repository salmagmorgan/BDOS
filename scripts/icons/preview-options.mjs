// Renders the icon designs side by side into one image, for choosing:
//   node scripts/icons/preview-options.mjs <output.png>
import { chromium } from '@playwright/test';
import { DESIGNS, LABELS } from './designs.mjs';

const out = process.argv[2] || 'icon-options.png';
const img = (svg, size, radius = 0) => `<img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" width="${size}" height="${size}" style="border-radius:${radius}px;display:block;">`;
const cols = Object.entries(DESIGNS).map(([key, d]) => `
  <div class="col">
    <div class="big">${img(d({ rounded: true }), 220)}</div>
    <div class="name">${LABELS[key]}</div>
    <div class="row dark">${img(d({ rounded: false }), 62, 14)}<span>iPhone</span>${img(d({ rounded: true, small: true }), 32)}<span>tab</span></div>
    <div class="row light">${img(d({ rounded: false }), 62, 14)}<span>iPhone</span>${img(d({ rounded: true, small: true }), 32)}<span>tab</span></div>
  </div>`).join('');
const html = `<html><head><style>
  body{margin:0;font-family:'Helvetica Neue',Arial,sans-serif;background:#F6F6FB;color:#1A1A2E;}
  .wrap{display:flex;gap:28px;padding:36px;}
  .col{background:#fff;border:1px solid #E3E3EF;border-radius:18px;padding:26px;display:flex;flex-direction:column;align-items:center;gap:14px;width:270px;}
  .name{font-size:20px;font-weight:700;}
  .row{display:flex;align-items:center;gap:10px;padding:12px 16px;border-radius:14px;width:100%;box-sizing:border-box;justify-content:center;font-size:12px;}
  .row.dark{background:#1C1C24;color:#ccc;} .row.light{background:#ECEBF3;color:#555;}
</style></head><body><div class="wrap">${cols}</div></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1010, height: 560 }, deviceScaleFactor: 2 });
await page.setContent(html);
await page.locator('.wrap').screenshot({ path: out });
await browser.close();
console.log('wrote', out);
