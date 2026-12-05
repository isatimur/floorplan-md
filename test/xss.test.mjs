// Every piece of user text must reach the page escaped. Two layers:
//   1. known attack strings in every text field, in every theme and on every paper;
//   2. a seeded property test with random hostile text (replay with the seed).
// The page may hold only the tags the engine writes, one script (the label fitter),
// and no event-handler attributes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPlans, renderPreview } from '../skills/floorplan-md/scripts/lib/render.mjs';
import { THEME_IDS } from '../skills/floorplan-md/scripts/themes/index.mjs';
import { PAPER_IDS } from '../skills/floorplan-md/scripts/lib/papers.mjs';
import { validate } from '../skills/floorplan-md/scripts/lib/validate.mjs';

const ATTACKS = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '"><svg onload=alert(1)>',
  "'><iframe src=javascript:alert(1)>",
  '</title><script>alert(1)</script>',
  '</style><script>alert(1)</script>',
  '</text><script>alert(1)</script><text>',
  '<b onmouseover=alert(1)>bold</b>',
  '&lt;script&gt; already escaped &amp; stays text',
];

const ALLOWED_TAGS = new Set(['html', 'head', 'meta', 'title', 'link', 'style', 'body', 'svg', 'defs', 'pattern', 'rect', 'path', 'circle', 'ellipse', 'g', 'text', 'filter', 'feTurbulence', 'feDisplacementMap', 'radialGradient', 'stop', 'section', 'script', 'figure', 'figcaption', 'span', 'div']);

function assertSafe(html, label) {
  const scripts = html.match(/<script\b/gi) || [];
  assert.equal(scripts.length, 1, `${label}: one script only`);
  const noScript = html.replace(/<script>[\s\S]*?<\/script>/, '').replace(/<style>[\s\S]*?<\/style>/, '');
  for (const [, name] of noScript.matchAll(/<\/?([a-zA-Z][a-zA-Z0-9]*)/g)) {
    assert.ok(ALLOWED_TAGS.has(name), `${label}: unexpected <${name}> tag`);
  }
  // Look at attribute names only: drop quoted values, which hold escaped text.
  for (const [tag] of noScript.matchAll(/<[a-z][^>]*>/gi)) {
    const bare = tag.replace(/"[^"]*"/g, '""');
    assert.doesNotMatch(bare, /\son[a-z]+\s*=/i, `${label}: event handler in ${tag.slice(0, 80)}`);
    assert.doesNotMatch(bare, /javascript:/i, `${label}: javascript: URL in ${tag.slice(0, 80)}`);
  }
}

/** A plan with the attack in every text field the user can write. */
function hostile(text) {
  return {
    title: text,
    subtitle: text,
    drawn_by: text,
    date: text,
    revision: text.slice(0, 20),
    plans: [
      {
        name: text,
        rooms: [
          { name: text, rect: [0, 0, 5, 4], furniture: [{ type: 'table-rect', at: [1, 1], label: text, chairs: 2 }] },
          { name: `${text} 2`, rect: [5, 0, 3, 4], doors: [{ wall: 'west', at: 1 }], windows: [{ wall: 'north', at: 1 }] },
        ],
      },
      { name: 'Up', rooms: [{ name: text, rect: [0, 0, 5, 4] }] },
    ],
  };
}

test('attack strings in every text field, theme and paper are escaped', () => {
  for (const attack of ATTACKS) {
    const d = hostile(attack.slice(0, 40));
    assert.deepEqual(validate(d).errors, [], attack);
    for (const theme of THEME_IDS) {
      for (const paper of PAPER_IDS) assertSafe(renderPlans(d, { theme, paper }).html, `${theme}/${paper}: ${attack}`);
    }
  }
});

test('the text shows up as text, escaped', () => {
  const html = renderPlans(hostile('<script>alert(1)</script>'), { theme: 'nordic' }).html;
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!html.includes('<script>alert(1)'));
});

test('the lang attribute cannot break out of its quotes', () => {
  const html = renderPlans({ title: 'T', lang: 'en', rooms: [{ name: 'A', rect: [0, 0, 4, 3] }] }).html;
  assertSafe(html, 'lang');
  // validate refuses a hostile tag; the renderer escapes it anyway.
  assert.match(validate({ title: 'T', lang: 'en" onload="alert(1)', rooms: [{ name: 'A', rect: [0, 0, 4, 3] }] }).errors.join(), /"lang"/);
});

test('preview escapes too', () => {
  assertSafe(renderPreview(hostile(ATTACKS[1].slice(0, 40))), 'preview');
});

test('the room kind can only be one of the known classes', () => {
  const { errors } = validate({ title: 'T', rooms: [{ name: 'A', rect: [0, 0, 4, 3], kind: '"><script>alert(1)</script>' }] });
  assert.match(errors.join(), /"kind"/);
});

// mulberry32: small, fast, deterministic.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PIECES = ['<', '>', '"', "'", '&', '/', '=', 'script', 'onerror', ' ', '\n', 'مرحبا', 'שלום', '種', '🌱', 'é', 'x', String.fromCharCode(0x202e), String.fromCharCode(0)];

test('property: random hostile text never injects markup', () => {
  const SEED = 20261204;
  const CASES = 200;
  const r = rng(SEED);
  const text = (max) => Array.from({ length: 1 + Math.floor(r() * max) }, () => PIECES[Math.floor(r() * PIECES.length)]).join('');
  for (let i = 0; i < CASES; i++) {
    const d = {
      title: 't' + text(10),
      subtitle: text(8),
      drawn_by: text(5),
      date: text(4),
      revision: text(3),
      rooms: [
        { name: 'a' + text(6), rect: [0, 0, 5, 4], furniture: [{ type: 'desk', at: [1, 1], label: text(5), chairs: 1 }] },
        { name: 'b' + text(6), rect: [5, 0, 3, 4] },
      ],
    };
    const theme = THEME_IDS[i % THEME_IDS.length];
    try {
      assertSafe(renderPlans(d, { theme }).html, `case ${i}`);
    } catch (e) {
      e.message += `\n(seed ${SEED}, case ${i}, doc ${JSON.stringify(d)})`;
      throw e;
    }
  }
});
