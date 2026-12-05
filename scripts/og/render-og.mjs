// Render the social preview and every icon:
//   site/og.png               1280x640, from scripts/og/og.html (uses site/shots/*.jpg)
//   site/favicon-32.png       32x32, from site/favicon.svg
//   site/apple-touch-icon.png 180x180, favicon on a solid background
//   .claude-plugin/icon.png   512x512, favicon on a solid background (plugin listing icon)
// Run: npm run og   (needs Playwright). Look at og.png with your own eyes afterwards.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadPlaywright } from '../load-playwright.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const ICON_BG = '#f3f4f1';

const { chromium } = loadPlaywright();
const browser = await chromium.launch();

const og = await browser.newPage({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 1 });
await og.goto(pathToFileURL(path.join(here, 'og.html')).href, { waitUntil: 'networkidle' });
await og.evaluate(() => document.fonts.ready);
const broken = await og.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.getAttribute('src')));
if (broken.length) throw new Error(`og.html: images did not load: ${broken.join(', ')}. Run npm run site first.`);
await og.screenshot({ path: path.join(root, 'site', 'og.png') });
console.log('site/og.png 1280x640');

const svg = readFileSync(path.join(root, 'site', 'favicon.svg'), 'utf8');
const ICONS = [
  [32, 'site/favicon-32.png', 0, null],
  [180, 'site/apple-touch-icon.png', 24, ICON_BG],
  [512, '.claude-plugin/icon.png', 64, ICON_BG],
];
for (const [size, file, pad, bg] of ICONS) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  const inner = size - 2 * pad;
  await page.setContent(
    `<html><body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center;background:${bg || 'transparent'}">` +
      svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `) +
      '</body></html>',
  );
  await page.screenshot({ path: path.join(root, file), omitBackground: !bg });
  console.log(`${file} ${size}x${size}`);
  await page.close();
}
await browser.close();
