// Repository checks that unit tests do not cover. CI runs them on every push,
// and test/repo.test.mjs runs them inside `npm test` too.
//   1. Manifests parse, carry the fields Claude Code and skills.sh need, and
//      every version agrees: package.json, plugin.json, SKILL.md, the engine, CHANGELOG.
//   2. Layout: no top-level bin/ (claude.ai and Cowork refuse the plugin) and no
//      top-level themes/ (Claude Code reads it as a plugin themes folder).
//   3. The skill: front matter, every ${CLAUDE_SKILL_DIR} path and link exists,
//      the schema copy matches schema/.
//   4. Site: every local link, asset, og:image, sitemap and robots URL exists;
//      every #anchor has an id; every <img> has alt text.
//   5. npm pack ships the runtime only.
//   6. After new-skill.mjs: no placeholder token is left anywhere.
// Run: npm run check
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Built from parts so new-skill.mjs does not replace them in this file.
const TOKENS = ['NAME', 'TITLE', 'TAGLINE'].map((t) => `__${t}__`);
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RUNTIME = /^(cli|schema|skills)\/|^(README\.md|CHANGELOG\.md|LICENSE|package\.json)$/;
const TEXT_EXT = /\.(mjs|js|json|md|html|css|svg|xml|txt|yml|yaml)$|^(LICENSE|\.gitignore)$/;

export function checkRepo({ root = ROOT, pack = true } = {}) {
  const problems = [];
  const notes = [];
  const fail = (msg) => problems.push(msg);
  const rel = (p) => path.join(root, p);
  const read = (p) => readFileSync(rel(p), 'utf8');
  const readJSON = (p) => {
    try {
      return JSON.parse(read(p));
    } catch (e) {
      fail(`${p}: ${e.message}`);
      return null;
    }
  };

  // 1. Manifests and versions.
  const pkg = readJSON('package.json') || {};
  const name = pkg.name;
  const version = pkg.version;
  const templateMode = name === TOKENS[0];
  if (templateMode) notes.push('template mode: names are placeholders; run scripts/new-skill.mjs to make a real skill');
  else if (!KEBAB.test(name || '')) fail(`package.json: name "${name}" is not kebab-case`);
  if (!/^\d+\.\d+\.\d+$/.test(version || '')) fail(`package.json: version "${version}" is not x.y.z`);
  if (pkg.engines?.node !== '>=20') fail('package.json: engines.node must be ">=20"');
  for (const key of ['description', 'repository', 'homepage', 'bugs', 'keywords', 'license', 'files']) if (!pkg[key]) fail(`package.json: missing "${key}"`);
  const binTarget = pkg.bin?.[name];
  if (binTarget !== `cli/${name}.mjs`) fail(`package.json: bin.${name} must be cli/${name}.mjs`);
  else if (!existsSync(rel(binTarget))) fail(`package.json: bin target ${binTarget} not found`);

  const plugin = readJSON('.claude-plugin/plugin.json');
  if (plugin) {
    for (const key of ['name', 'version', 'description', 'author', 'license', 'homepage', 'repository']) if (!plugin[key]) fail(`plugin.json: missing "${key}"`);
    if (plugin.name !== name) fail(`plugin.json: name "${plugin.name}" differs from package.json "${name}"`);
    if (plugin.version !== version) fail(`plugin.json: version ${plugin.version} differs from package.json ${version}`);
    if (plugin.repository !== `https://github.com/isatimur/${name}`) fail('plugin.json: repository must be https://github.com/isatimur/<name>');
  }
  const market = readJSON('.claude-plugin/marketplace.json');
  if (market) {
    if (market.name !== name) fail(`marketplace.json: name "${market.name}" differs from package.json "${name}"`);
    if (!market.owner?.name) fail('marketplace.json: missing owner.name');
    if (!Array.isArray(market.plugins) || market.plugins.length !== 1) fail('marketplace.json: list exactly one plugin');
    for (const entry of market.plugins || []) {
      if (entry.name !== name) fail(`marketplace.json: plugin "${entry.name}" differs from "${name}"`);
      if (entry.source !== './') fail('marketplace.json: plugin source must be "./"');
      else if (!existsSync(rel(`skills/${name}/SKILL.md`))) fail(`marketplace.json: no skills/${name}/SKILL.md under the plugin source`);
    }
  }
  const icon = rel('.claude-plugin/icon.png');
  if (!existsSync(icon)) fail('.claude-plugin/icon.png missing (run npm run og)');
  else {
    const buf = readFileSync(icon);
    const [w, h] = [buf.readUInt32BE(16), buf.readUInt32BE(20)];
    if (w !== h || w < 512 || w > 2048) fail(`.claude-plugin/icon.png is ${w}x${h}; it must be square, 512 to 2048 px`);
  }
  const skillsSh = readJSON('skills.sh.json');
  for (const g of skillsSh?.groupings || []) {
    for (const s of g.skills || []) if (!existsSync(rel(`skills/${s}/SKILL.md`))) fail(`skills.sh.json: skills/${s}/SKILL.md not found`);
  }
  if (skillsSh && !skillsSh.groupings?.length) fail('skills.sh.json: no groupings');
  const engineFile = `skills/${name}/scripts/${name}.mjs`;
  if (!existsSync(rel(engineFile))) fail(`${engineFile} not found`);
  else {
    const v = read(engineFile).match(/export const VERSION = '([^']+)'/)?.[1];
    if (v !== version) fail(`${engineFile}: VERSION ${v} differs from package.json ${version}`);
  }
  if (existsSync(rel('CHANGELOG.md')) && !read('CHANGELOG.md').includes(`## [${version}]`)) fail(`CHANGELOG.md: no "## [${version}]" section`);

  // 2. Layout.
  if (existsSync(rel('bin'))) fail('bin/: a top-level bin/ folder blocks plugin install in claude.ai and Cowork; use cli/');
  if (existsSync(rel('themes'))) fail('themes/: Claude Code reads a top-level themes/ as plugin themes; keep themes inside the skill');
  for (const must of ['README.md', 'LICENSE', 'CHANGELOG.md', 'CONTRIBUTING.md', 'SECURITY.md', 'CODE_OF_CONDUCT.md', '.github/workflows/ci.yml', '.github/workflows/pages.yml', '.github/workflows/release.yml']) {
    if (!existsSync(rel(must))) fail(`${must} missing`);
  }

  // 3. The skill.
  const skillPath = `skills/${name}/SKILL.md`;
  if (existsSync(rel(skillPath))) {
    const md = read(skillPath);
    const fm = md.match(/^---\n([\s\S]*?)\n---\n/)?.[1];
    if (!fm) fail(`${skillPath}: missing YAML front matter`);
    else {
      const fmName = fm.match(/^name:\s*(.+)$/m)?.[1].trim();
      const desc = fm.match(/^description:\s*(.+)$/m)?.[1].trim() || '';
      const fmVersion = fm.match(/^\s+version:\s*"?([^"\n]+)"?$/m)?.[1];
      if (fmName !== name) fail(`${skillPath}: name "${fmName}" differs from "${name}"`);
      if (desc.length < 50 || desc.length > 1024) fail(`${skillPath}: description has ${desc.length} characters; use 50 to 1024`);
      if (fmVersion !== version) fail(`${skillPath}: metadata.version ${fmVersion} differs from package.json ${version}`);
    }
    for (const [, p] of md.matchAll(/\$\{CLAUDE_SKILL_DIR\}\/([\w./-]+)/g)) {
      if (!existsSync(rel(`skills/${name}/${p}`))) fail(`${skillPath}: \${CLAUDE_SKILL_DIR}/${p} not found`);
    }
    for (const [, href] of md.matchAll(/\]\(([^)#\s]+)\)/g)) {
      if (!/^https?:/.test(href) && !existsSync(rel(`skills/${name}/${href}`))) fail(`${skillPath}: link ${href} not found`);
    }
  }
  const schemaA = `schema/${name}.schema.json`;
  const schemaB = `skills/${name}/schema.json`;
  if (!existsSync(rel(schemaA)) || !existsSync(rel(schemaB))) fail(`${schemaA} and ${schemaB} must both exist`);
  else if (read(schemaA) !== read(schemaB)) fail(`${schemaB} differs from ${schemaA}; copy it again`);

  // 4. Site.
  const siteUrl = `https://isatimur.github.io/${name}/`;
  const basePath = `/${name}/`;
  const site = rel('site');
  const pages = existsSync(site) ? readdirSync(site).filter((f) => f.endsWith('.html')) : [];
  if (!pages.includes('index.html') || !pages.includes('404.html')) fail('site/: needs index.html and 404.html');
  for (const f of ['og.png', 'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'robots.txt', 'sitemap.xml']) if (!existsSync(path.join(site, f))) fail(`site/${f} missing`);
  let links = 0;
  const checkRef = (from, raw, ids) => {
    let ref = raw.replace(/&amp;/g, '&');
    const prefix = [siteUrl, basePath].find((b) => ref.startsWith(b));
    if (prefix) {
      // An absolute URL names a page; "/name/#x" is the home page, not this one.
      ref = ref.slice(prefix.length);
      if (ref === '' || ref.startsWith('#')) ref = 'index.html';
    } else if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(ref)) return;
    const [p, hash] = ref.split('#');
    links++;
    if (!p) {
      if (hash && ids && !ids.has(hash)) fail(`site/${from}: #${hash} has no matching id`);
      return;
    }
    const target = path.normalize(path.join(site, decodeURIComponent(p.replace(/\?.*$/, '')), p.endsWith('/') || p === './' ? 'index.html' : ''));
    if (path.relative(site, target).startsWith('..')) fail(`site/${from}: ${raw} points outside site/`);
    else if (!existsSync(target) || !statSync(target).isFile()) fail(`site/${from}: ${raw} does not exist`);
  };
  for (const page of pages) {
    const html = readFileSync(path.join(site, page), 'utf8');
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    for (const [, v] of html.matchAll(/\s(?:href|src|poster)="([^"]+)"/g)) checkRef(page, v, ids);
    for (const [, v] of html.matchAll(/\ssrcset="([^"]+)"/g)) for (const part of v.split(',')) checkRef(page, part.trim().split(/\s+/)[0], ids);
    for (const [, v] of html.matchAll(/\scontent="([^"]+)"/g)) if (v.startsWith(siteUrl)) checkRef(page, v, ids);
    for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) if (!/\salt="/.test(tag)) fail(`site/${page}: <img> without alt: ${tag.slice(0, 80)}`);
    if (page === 'index.html' && !html.includes(`content="${siteUrl}og.png"`)) fail('site/index.html: og:image must be the absolute URL of og.png');
  }
  for (const f of ['sitemap.xml', 'robots.txt']) {
    if (!existsSync(path.join(site, f))) continue;
    const text = readFileSync(path.join(site, f), 'utf8');
    for (const [, a, b] of text.matchAll(/<loc>([^<]+)<\/loc>|^Sitemap: (\S+)$/gm)) {
      const url = a || b;
      if (!url.startsWith(siteUrl)) fail(`site/${f}: ${url} is not under ${siteUrl}`);
      else checkRef(f, url, null);
    }
  }

  // 5. npm pack contents.
  if (pack) {
    try {
      const out = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      const files = JSON.parse(out)[0].files.map((f) => f.path);
      for (const f of files) if (!RUNTIME.test(f)) fail(`npm pack: ships ${f}, which is not runtime`);
      for (const must of [`cli/${name}.mjs`, skillPath, engineFile, `skills/${name}/schema.json`, schemaA, 'README.md', 'LICENSE']) {
        if (!files.includes(must)) fail(`npm pack: does not ship ${must}`);
      }
      notes.push(`npm pack: ${files.length} files, runtime only`);
    } catch (e) {
      fail(`npm pack --dry-run failed: ${e.message.split('\n')[0]}`);
    }
  }

  // 6. Leftover placeholders.
  if (!templateMode) {
    const walk = (dir) => {
      for (const entry of readdirSync(path.join(root, dir), { withFileTypes: true })) {
        const p = dir ? `${dir}/${entry.name}` : entry.name;
        if (['.git', 'node_modules', '.cache'].includes(entry.name)) continue;
        for (const t of TOKENS) if (entry.name.includes(t)) fail(`${p}: the path still holds ${t}`);
        if (entry.isDirectory()) walk(p);
        else if (TEXT_EXT.test(entry.name)) {
          const text = read(p);
          for (const t of TOKENS) if (text.includes(t)) fail(`${p}: still holds ${t}`);
        }
      }
    };
    walk('');
  }

  return { problems, notes, links, pages: pages.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { problems, notes, links, pages } = checkRepo();
  for (const n of notes) console.log(`note: ${n}`);
  if (problems.length) {
    for (const p of problems) console.error(`FAIL ${p}`);
    console.error(`${problems.length} problem${problems.length === 1 ? '' : 's'}`);
    process.exit(1);
  }
  console.log(`ok: manifests, versions, layout, skill, ${links} site links in ${pages} pages`);
}
