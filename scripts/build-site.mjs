// Build the website assets from the real engine. Never hand-draw a sample.
//   site/examples/<example>-<theme>.html  every example in every theme
//   site/shots/<theme>.jpg                 the studio flat in each theme (the themes gallery)
//   site/shots/<example>.jpg               each example in its own theme (the examples section and the hero)
//   site/sitemap.xml                       the home page plus every example page
// Run: npm run site            (shots need Playwright; skip them with --no-shots)
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPlans } from '../skills/floorplan-md/scripts/lib/render.mjs';
import { validate } from '../skills/floorplan-md/scripts/lib/validate.mjs';
import { parseYaml } from '../skills/floorplan-md/scripts/lib/yaml.mjs';
import { THEME_IDS } from '../skills/floorplan-md/scripts/themes/index.mjs';

const SITE_URL = 'https://isatimur.github.io/floorplan-md/';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = path.join(root, 'site');
const exDir = path.join(site, 'examples');
const shotDir = path.join(site, 'shots');
rmSync(exDir, { recursive: true, force: true });
rmSync(shotDir, { recursive: true, force: true });
for (const d of [exDir, shotDir]) mkdirSync(d, { recursive: true });

const GALLERY_EXAMPLE = 'studio-flat';
const examples = readdirSync(path.join(root, 'examples')).filter((f) => /\.ya?ml$/.test(f)).sort();
const pages = [];
const docs = {};
for (const file of examples) {
  const name = file.replace(/\.ya?ml$/, '');
  const doc = parseYaml(readFileSync(path.join(root, 'examples', file), 'utf8'));
  const { errors } = validate(doc);
  if (errors.length) throw new Error(`${file}: ${errors.join('; ')}`);
  docs[name] = doc;
  for (const theme of THEME_IDS) {
    const out = path.join(exDir, `${name}-${theme}.html`);
    writeFileSync(out, renderPlans(doc, { theme }).html);
    pages.push({ out, name, theme });
  }
}
console.log(`rendered ${pages.length} pages into site/examples/`);

const today = new Date().toISOString().slice(0, 10);
const urls = [`  <url><loc>${SITE_URL}</loc><lastmod>${today}</lastmod></url>`].concat(pages.map((p) => `  <url><loc>${SITE_URL}examples/${path.basename(p.out)}</loc></url>`));
writeFileSync(path.join(site, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
console.log(`wrote site/sitemap.xml: ${urls.length} URLs`);

if (!process.argv.includes('--no-shots')) {
  const { loadPlaywright, openCard } = await import('./load-playwright.mjs');
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 1.5 });
  const shoot = async (p, target) => {
    await openCard(page, p.out);
    const fit = await page.evaluate(() => document.documentElement.dataset.fit);
    if (fit !== 'ok') throw new Error(`${p.out}: a label reaches outside the sheet`);
    await (await page.$('.sheet')).screenshot({ path: path.join(shotDir, target), type: 'jpeg', quality: 84 });
    console.log(`shot site/shots/${target}`);
  };
  for (const p of pages) {
    if (p.name === GALLERY_EXAMPLE) await shoot(p, `${p.theme}.jpg`);
    if (p.theme === docs[p.name].theme) await shoot(p, `${p.name}.jpg`);
  }
  await browser.close();
}
