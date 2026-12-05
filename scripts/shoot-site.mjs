// Full-page screenshots of the website at 1440, 768 and 390 px wide, plus the 404 page.
// Serves site/ at /floorplan-md/ on a local port, as GitHub Pages does, so root-relative
// links on the 404 page resolve. Fails when any page scrolls sideways.
// Run: npm run shots [-- outDir]   (needs Playwright)
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPlaywright } from './load-playwright.mjs';

const BASE = '/floorplan-md/';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = path.join(root, 'site');
const out = path.resolve(process.argv[2] || path.join(root, '.cache', 'site-shots'));
mkdirSync(out, { recursive: true });

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain',
};
const server = createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let rel = url.startsWith(BASE) ? url.slice(BASE.length) : null;
  if (rel !== null && (rel === '' || rel.endsWith('/'))) rel += 'index.html';
  const file = rel === null ? null : path.join(site, rel);
  if (!file || !file.startsWith(site) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { 'content-type': TYPES['.html'] });
    res.end(readFileSync(path.join(site, '404.html')));
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}${BASE}`;

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
const SIZES = [
  ['1440', { width: 1440, height: 900 }],
  ['768', { width: 768, height: 1024 }],
  ['390', { width: 390, height: 844 }],
];
const PAGES = [['site', ''], ['404', 'no-such-page']];
let problems = 0;
for (const [prefix, url] of PAGES) {
  for (const [size, viewport] of SIZES) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    const res = await page.goto(base + url, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => document.querySelectorAll('img[loading=lazy]').forEach((i) => { i.loading = 'eager'; }));
    await page.waitForLoadState('networkidle');
    // Switching loading to eager does not wait for the images; wait until each one is done.
    await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 15000 }).catch(() => {});
    const info = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      broken: [...document.images].filter((i) => !i.complete || !i.naturalWidth).map((i) => i.getAttribute('src')),
    }));
    const shot = path.join(out, `${prefix}-${size}.png`);
    await page.screenshot({ path: shot, fullPage: true });
    const want = url ? 404 : 200;
    const bad = info.overflow > 0 || info.broken.length || res.status() !== want;
    if (bad) problems++;
    console.log(`${bad ? 'FAIL' : 'ok  '} ${path.relative(process.cwd(), shot)} status=${res.status()} overflow=${info.overflow}px${info.broken.length ? ` broken=${info.broken.join(',')}` : ''}`);
    await page.close();
  }
}
await browser.close();
server.close();
process.exit(problems ? 1 : 0);
