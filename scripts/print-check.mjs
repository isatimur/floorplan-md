// Prove the print layout: render every example in every theme on every paper, print each to PDF
// in Chromium, and require one page per plan, at the paper's true size, with every label on the sheet.
// Run: npm run print-check [-- outDir]   (needs Playwright, see load-playwright.mjs)
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPlaywright, openCard, countPdfPages } from './load-playwright.mjs';
import { renderPlans } from '../skills/floorplan-md/scripts/lib/render.mjs';
import { validate } from '../skills/floorplan-md/scripts/lib/validate.mjs';
import { parseYaml } from '../skills/floorplan-md/scripts/lib/yaml.mjs';
import { PAPERS, PAPER_IDS } from '../skills/floorplan-md/scripts/lib/papers.mjs';
import { THEME_IDS } from '../skills/floorplan-md/scripts/themes/index.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = process.argv[2] || path.join(root, '.cache', 'print-check');
mkdirSync(outDir, { recursive: true });

const PT_PER_MM = 72 / 25.4;
const examples = readdirSync(path.join(root, 'examples')).filter((f) => /\.ya?ml$/.test(f)).sort();
if (!examples.length) throw new Error('no examples/*.yaml to check');

/** The first page size in points, from the PDF's MediaBox. */
function mediaBox(buf) {
  const m = buf.toString('latin1').match(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/);
  return m ? [Number(m[3]) - Number(m[1]), Number(m[4]) - Number(m[2])] : [0, 0];
}

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
const page = await browser.newPage();
let failures = 0;
let total = 0;
for (const file of examples) {
  const doc = parseYaml(readFileSync(path.join(root, 'examples', file), 'utf8'));
  const { errors } = validate(doc);
  if (errors.length) throw new Error(`${file}: ${errors.join('; ')}`);
  const sheets = doc.plans ? doc.plans.length : 1;
  for (const theme of THEME_IDS) {
    for (const paper of PAPER_IDS) {
      const name = `${path.basename(file).replace(/\.ya?ml$/, '')}-${theme}-${paper}`;
      const html = path.join(outDir, `${name}.html`);
      const { info } = (() => {
        const r = renderPlans(doc, { theme, paper });
        writeFileSync(html, r.html);
        return r;
      })();
      await openCard(page, html);
      await page.emulateMedia({ media: 'print' });
      const fit = await page.evaluate(() => document.documentElement.dataset.fit);
      const pdf = await page.pdf({ path: path.join(outDir, `${name}.pdf`), preferCSSPageSize: true, printBackground: true });
      await page.emulateMedia({ media: 'screen' });
      const pages = countPdfPages(pdf);
      const [w, h] = mediaBox(pdf);
      const p = PAPERS[paper];
      const want = [p.w * PT_PER_MM, p.h * PT_PER_MM].sort((a, b) => a - b);
      const got = [w, h].sort((a, b) => a - b);
      const sizeOk = Math.abs(got[0] - want[0]) < 1.5 && Math.abs(got[1] - want[1]) < 1.5;
      const ok = pages === sheets && fit === 'ok' && sizeOk;
      total++;
      if (!ok) failures++;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${pages}/${sheets} page${sheets === 1 ? '' : 's'}, ${info.orientation} ${info.scale}, ${w.toFixed(0)}x${h.toFixed(0)}pt, fit=${fit}`);
    }
  }
}
await browser.close();
console.log(failures ? `${failures} of ${total} layouts failed` : `all ${total} layouts print one sheet per plan at the true paper size, with every label on the sheet (PDFs in ${path.relative(root, outDir) || outDir})`);
process.exit(failures ? 1 : 0);
