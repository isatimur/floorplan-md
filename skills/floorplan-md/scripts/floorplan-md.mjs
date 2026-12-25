#!/usr/bin/env node
// floorplan-md engine. Zero runtime dependencies. Node 20 or newer.
// The engine lives inside the skill folder, so a skill installed on its own
// (skills.sh or the plugin) carries the whole CLI.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate } from './lib/validate.mjs';
import { renderPlans, renderPreview } from './lib/render.mjs';
import { parseYaml, YamlError } from './lib/yaml.mjs';
import { PAPERS, PAPER_IDS, DEFAULT_PAPER, ORIENTATIONS } from './lib/papers.mjs';
import { ALL_SCALES, scaleLabel } from './lib/units.mjs';
import { chooseSheet } from './lib/layout.mjs';
import { THEMES, THEME_IDS, DEFAULT_THEME } from './themes/index.mjs';

export const VERSION = '0.1.1';

const HELP = `floorplan-md ${VERSION}: a short text file to a clean, scaled floor plan

Usage:
  floorplan-md validate <plan.yaml>
  floorplan-md render   <plan.yaml> [--theme <id>] [--paper a4|a3|letter] [--orientation auto|landscape|portrait] [--scale auto|1:50] [--out plan.html]
  floorplan-md preview  <plan.yaml> [--themes a,b,c] [--paper a4|a3|letter] [--out previews.html]
  floorplan-md pdf      <plan.html> [--out plan.pdf]      (needs Playwright)
  floorplan-md themes
  floorplan-md help | --version

Themes: ${THEME_IDS.join(', ')} (default ${DEFAULT_THEME})
Paper:  ${PAPER_IDS.join(', ')} (default ${DEFAULT_PAPER}); the sheet turns to landscape when that fits the plan better
Scale:  auto picks the largest standard scale that fits (1:20 to 1:500; feet files use 1/4" = 1'-0" and its neighbours)
Options:
  --no-webfonts   Do not link Google Fonts; use local fonts only.

The plan is YAML (JSON also works). It is an illustration, not a survey.
Exit codes: 0 ok, 1 invalid input or failed command, 2 usage error.
`;

const FLAGS = new Set(['help', 'version', 'no-webfonts', 'json']);

export function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h') out.help = true;
    else if (a === '-v') out.version = true;
    else if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      const key = eq === -1 ? a.slice(2) : a.slice(2, eq);
      if (eq !== -1) out[key] = a.slice(eq + 1);
      else if (!FLAGS.has(key) && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) out[key] = argv[++i];
      else out[key] = true;
    } else out._.push(a);
  }
  return out;
}

class UsageError extends Error {}

function readDoc(file) {
  if (!file) throw new UsageError('Missing the plan file (YAML or JSON).');
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (e) {
    throw new Error(`cannot read ${file}: ${e.code === 'ENOENT' ? 'no such file' : e.message}`);
  }
  try {
    return parseYaml(text);
  } catch (e) {
    if (e instanceof YamlError) throw new Error(`${file} is not valid YAML: ${e.message}`);
    throw e;
  }
}

/** Validate and print warnings; throw with every error listed. */
function checked(file, overrides) {
  const doc = readDoc(file);
  const { errors, warnings, model } = validate(doc, overrides);
  for (const w of warnings) process.stderr.write(`warning: ${w}\n`);
  if (errors.length) {
    throw new Error(`${file}: ${errors.length} problem${errors.length > 1 ? 's' : ''}\n${errors.map((e) => `  - ${e}`).join('\n')}`);
  }
  return { doc, model };
}

function write(out, content) {
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, content);
}

/** The output path next to the input: plan.yaml -> plan.html. */
const nextTo = (file, suffix) => path.join(path.dirname(file), path.basename(file).replace(/\.(ya?ml|json)$/i, '') + suffix);

function option(value, allowed, name) {
  if (value === undefined) return undefined;
  if (value === true || !allowed.includes(value)) throw new UsageError(`--${name} needs one of: ${allowed.join(', ')}`);
  return value;
}

function scaleOption(value) {
  if (value === undefined || value === 'auto') return undefined;
  const n = typeof value === 'string' ? Number(value.replace(/^1\s*:/, '')) : NaN;
  if (!ALL_SCALES.includes(n)) throw new UsageError(`--scale needs auto or one of: ${ALL_SCALES.map((s) => `1:${s}`).join(', ')}`);
  return n;
}

export async function run(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const [cmd, file] = args._;
  if (args.version || cmd === 'version') return void process.stdout.write(`${VERSION}\n`);
  if (!cmd || args.help || cmd === 'help') return void process.stdout.write(HELP);
  const webfonts = !args['no-webfonts'];
  switch (cmd) {
    case 'validate': {
      const overrides = { scale: scaleOption(args.scale), paper: option(args.paper, PAPER_IDS, 'paper'), orientation: option(args.orientation, ORIENTATIONS, 'orientation') };
      const { model } = checked(file, overrides);
      const rooms = model.plans.reduce((s, p) => s + p.rooms.length, 0);
      const sheet = chooseSheet(model, overrides);
      process.stdout.write(
        `ok: ${file} is valid: ${model.plans.length} plan${model.plans.length === 1 ? '' : 's'}, ${rooms} room${rooms === 1 ? '' : 's'}; ` +
          `it fits ${PAPERS[sheet.paperId].label} ${sheet.orientation} at ${scaleLabel(sheet.den, model.units)}\n`,
      );
      return;
    }
    case 'render': {
      const overrides = {
        theme: option(args.theme, THEME_IDS, 'theme'),
        paper: option(args.paper, PAPER_IDS, 'paper'),
        orientation: option(args.orientation, ORIENTATIONS, 'orientation'),
        scale: scaleOption(args.scale),
      };
      const { doc } = checked(file, overrides);
      const out = typeof args.out === 'string' ? args.out : nextTo(file, '.html');
      const { html, info } = renderPlans(doc, { ...overrides, webfonts });
      write(out, html);
      process.stdout.write(`wrote ${out}: theme ${info.theme}, ${info.paper} ${info.orientation}, scale ${info.scale}, ${info.sheets} sheet${info.sheets === 1 ? '' : 's'}\n`);
      return;
    }
    case 'preview': {
      const overrides = { paper: option(args.paper, PAPER_IDS, 'paper'), orientation: option(args.orientation, ORIENTATIONS, 'orientation'), scale: scaleOption(args.scale) };
      const { doc } = checked(file, overrides);
      const themes = typeof args.themes === 'string' ? args.themes.split(',').map((s) => s.trim()).filter(Boolean) : ['blueprint', 'estate', 'nordic'];
      for (const t of themes) option(t, THEME_IDS, 'themes');
      const out = typeof args.out === 'string' ? args.out : nextTo(file, '-previews.html');
      write(out, renderPreview(doc, { themes, ...overrides, webfonts }));
      process.stdout.write(`wrote ${out}: ${themes.length} theme preview${themes.length === 1 ? '' : 's'} (${themes.join(', ')})\n`);
      return;
    }
    case 'pdf': {
      if (!file) throw new UsageError('Missing the HTML file.');
      if (!fs.existsSync(file)) throw new Error(`cannot read ${file}: no such file`);
      const { htmlToPdf } = await import('./lib/pdf.mjs');
      const out = typeof args.out === 'string' ? args.out : file.replace(/\.html?$/i, '') + '.pdf';
      const { pages } = await htmlToPdf(file, out);
      process.stdout.write(`wrote ${out}: ${pages} page${pages === 1 ? '' : 's'}\n`);
      return;
    }
    case 'themes': {
      if (args.json) {
        const list = THEME_IDS.map((id) => ({ id, label: THEMES[id].label, mood: THEMES[id].mood }));
        process.stdout.write(JSON.stringify(list, null, 2) + '\n');
      } else {
        for (const id of THEME_IDS) process.stdout.write(`${id.padEnd(10)} ${THEMES[id].label}: ${THEMES[id].mood}\n`);
      }
      return;
    }
    default:
      throw new UsageError(`Unknown command "${cmd}".`);
  }
}

/** Run the CLI and turn errors into exit codes. */
export async function main(argv) {
  process.stdout.on('error', (e) => {
    if (e.code === 'EPIPE') process.exit(0);
    throw e;
  });
  try {
    await run(argv);
  } catch (e) {
    if (e instanceof UsageError) {
      process.stderr.write(`${e.message}\n\n${HELP}`);
      process.exitCode = 2;
    } else {
      process.stderr.write(`error: ${e.message}\n`);
      process.exitCode = 1;
    }
  }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
