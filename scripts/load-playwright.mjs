// Find a Playwright install for the screenshot and print scripts.
// Order: the PLAYWRIGHT_PATH environment variable, a normal `playwright`
// resolve, then global installs next to the running Node.
// Playwright is never a dependency of this package.
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function loadPlaywright() {
  const require = createRequire(import.meta.url);
  const globalModules = path.join(path.dirname(path.dirname(process.execPath)), 'lib', 'node_modules');
  const candidates = [
    process.env.PLAYWRIGHT_PATH,
    'playwright',
    path.join(globalModules, 'playwright'),
    path.join(globalModules, '@playwright/cli/node_modules/playwright'),
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      return require(candidate);
    } catch {
      /* try the next one */
    }
  }
  throw new Error(
    `Playwright not found (tried: ${candidates.join(', ')}).\n` +
      'Install it with: npm i --no-save playwright && npx playwright install chromium\n' +
      'or point PLAYWRIGHT_PATH at an existing install.',
  );
}

/** Open a rendered card file and wait until fonts load and the fit script has run. */
export async function openCard(page, file) {
  await page.goto(pathToFileURL(path.resolve(file)).href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => document.documentElement.dataset.fit !== 'pending');
}

/** Count pages in a PDF buffer. */
export function countPdfPages(buf) {
  return (buf.toString('latin1').match(/\/Type\s*\/Page(?![a-z])/g) || []).length;
}
