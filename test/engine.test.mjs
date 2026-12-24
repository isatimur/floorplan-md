// Engine tests: validation (shape and geometry), areas, scale and paper, rendering,
// right-to-left and non-Latin text, schema agreement.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate, LIMITS, REQUIRED, KINDS, TOP_FIELDS, ROOM_FIELDS, DOOR_FIELDS, WINDOW_FIELDS, FURNITURE_FIELDS, DOOR_TYPES } from '../skills/floorplan-md/scripts/lib/validate.mjs';
import { compile } from '../skills/floorplan-md/scripts/lib/model.mjs';
import { renderPlans, renderPreview, DISCLAIMER } from '../skills/floorplan-md/scripts/lib/render.mjs';
import { parseYaml } from '../skills/floorplan-md/scripts/lib/yaml.mjs';
import { langDir, textDir, esc } from '../skills/floorplan-md/scripts/lib/text.mjs';
import { PAPERS, PAPER_IDS, ORIENTATIONS } from '../skills/floorplan-md/scripts/lib/papers.mjs';
import { FURNITURE_TYPES } from '../skills/floorplan-md/scripts/lib/furniture.mjs';
import { fmtArea, fmtLength, scaleLabel, METRIC_SCALES, IMPERIAL_SCALES } from '../skills/floorplan-md/scripts/lib/units.mjs';
import { chooseSheet } from '../skills/floorplan-md/scripts/lib/layout.mjs';
import * as G from '../skills/floorplan-md/scripts/lib/geom.mjs';
import { THEMES, THEME_IDS, DEFAULT_THEME } from '../skills/floorplan-md/scripts/themes/index.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const examples = fs.readdirSync(path.join(root, 'examples')).filter((f) => /\.ya?ml$/.test(f));
const load = (f) => parseYaml(fs.readFileSync(path.join(root, 'examples', f), 'utf8'));
const doc = (rooms, extra = {}) => ({ title: 'T', rooms, ...extra });
const room = (name, rect, extra = {}) => ({ name, rect, ...extra });
const errorsOf = (d) => validate(d).errors.join('\n');

test('there are at least five examples, and every one is valid', () => {
  assert.ok(examples.length >= 5);
  for (const f of examples) {
    const { errors } = validate(load(f));
    assert.deepEqual(errors, [], f);
  }
});

test('validate: required fields, unknown fields, enums and types', () => {
  assert.deepEqual(validate(doc([room('A', [0, 0, 4, 3])])).errors, []);
  assert.match(errorsOf({ rooms: [room('A', [0, 0, 4, 3])] }), /"title" is required/);
  assert.match(errorsOf(doc([room('A', [0, 0, 4, 3])], { colour: 'red' })), /unknown field "colour"/);
  assert.match(errorsOf(doc([room('A', [0, 0, 4, 3])], { theme: 'neon' })), /"theme" is "neon"; use one of: blueprint/);
  assert.match(errorsOf(doc([room('A', [0, 0, 4, 3])], { paper: 'a0' })), /"paper"/);
  assert.match(errorsOf(doc([room('A', [0, 0, 4, 3])], { units: 'yd' })), /"units"/);
  assert.match(errorsOf(doc([room('A', [0, 0, 4, 3])], { lang: 'english!' })), /"lang"/);
  assert.match(errorsOf(doc([room('A', [0, 0, 4, 3])], { title: 'x'.repeat(121) })), /121 characters; the limit is 120/);
  assert.match(errorsOf(doc([room('A', [0, 0, 4, 3])], { subtitle: 5 })), /"subtitle" must be text/);
  assert.match(errorsOf(doc([room('A', [0, 0, 4, 3], { kind: 'cave' })])), /"kind"/);
  assert.match(errorsOf([]), /one map of fields/);
  assert.match(errorsOf({ title: 'T' }), /add "rooms"/);
  assert.match(errorsOf({ title: 'T', rooms: [], }), /at least one room/);
  assert.match(errorsOf({ title: 'T', rooms: [room('A', [0, 0, 1, 1])], plans: [] }), /either "rooms"/);
});

test('validate: every error says where it is', () => {
  const e = errorsOf(doc([room('Den', [0, 0, 4, 3], { windows: [{ wall: 'up', at: 1 }], doors: [{ wall: 'north' }] })]));
  assert.match(e, /room "Den", window 1: "wall" is "up"; use north, east, south or west/);
  assert.match(e, /room "Den", door 1: "at" is required/);
});

test('rooms: rect numbers, polygon corners, unclosed and crossing outlines', () => {
  assert.match(errorsOf(doc([room('A', [0, 0, 0, 3])])), /rect\[2\] must be more than 0/);
  assert.match(errorsOf(doc([room('A', [0, 0, 4])])), /four numbers/);
  assert.match(errorsOf(doc([{ name: 'A', rect: [0, 0, 1, 1], points: [[0, 0], [1, 0], [1, 1]] }])), /"rect" or "points", not both/);
  assert.match(errorsOf(doc([{ name: 'A' }])), /give the room a "rect"/);
  assert.match(errorsOf(doc([{ name: 'A', points: [[0, 0], [4, 0]] }])), /at least 3 corners/);
  // Not closed: the last point nearly meets the first.
  assert.match(errorsOf(doc([{ name: 'L', points: [[0, 0], [4, 0], [4, 3], [0, 3], [0, 0.02]] }])), /does not close\. The last point is 0\.02 m from the first/);
  // Closed by repeating the first point: fine, and the same room.
  assert.deepEqual(validate(doc([{ name: 'L', points: [[0, 0], [4, 0], [4, 3], [0, 3], [0, 0]] }])).errors, []);
  assert.match(errorsOf(doc([{ name: 'B', points: [[0, 0], [4, 0], [0, 3], [4, 3]] }])), /crosses itself/);
  assert.match(errorsOf(doc([{ name: 'F', points: [[0, 0], [2, 0], [4, 0]] }])), /no area/);
  assert.match(errorsOf(doc([{ name: 'D', points: [[0, 0], [0, 0], [4, 0], [4, 3]] }])), /the same point/);
  assert.match(errorsOf(doc([room('Tiny', [0, 0, 0.15, 3])])), /too small for its walls/);
});

test('rooms may touch but not overlap', () => {
  assert.deepEqual(validate(doc([room('A', [0, 0, 4, 3]), room('B', [4, 0, 3, 3])])).errors, []);
  const overlap = errorsOf(doc([room('Kitchen', [0, 0, 4, 3]), room('Hall', [3, 1, 3, 3])]));
  assert.match(overlap, /"Kitchen" overlaps "Hall" by about 2\.0 m²/);
  assert.match(errorsOf(doc([room('A', [0, 0, 4, 3]), room('B', [0, 0, 4, 3])])), /overlaps/);
  assert.match(errorsOf(doc([room('Big', [0, 0, 8, 8]), room('Small', [2, 2, 1, 1])])), /overlaps/);
  // A polygon against a rectangle.
  assert.match(errorsOf(doc([{ name: 'P', points: [[0, 0], [4, 0], [4, 4], [0, 4]] }, room('R', [3, 3, 3, 3])])), /overlaps/);
  assert.deepEqual(validate(doc([{ name: 'P', points: [[0, 0], [4, 0], [4, 4]] }, room('R', [4, 0, 3, 3])])).errors, []);
  // Rooms on different plans never clash.
  const two = { title: 'T', plans: [{ name: 'Down', rooms: [room('A', [0, 0, 4, 3])] }, { name: 'Up', rooms: [room('A', [0, 0, 4, 3])] }] };
  assert.deepEqual(validate(two).errors, []);
});

test('doors and windows: on a wall, inside its length, not on top of each other', () => {
  const rooms = (openings) => doc([room('A', [0, 0, 4, 3], openings)]);
  assert.deepEqual(validate(rooms({ doors: [{ wall: 'south', at: 1, width: 0.9 }], windows: [{ wall: 'north', at: 'center' }] })).errors, []);
  assert.match(errorsOf(rooms({ doors: [{ wall: 'south', at: 3.5, width: 0.9 }] })), /does not fit its wall: it spans 3\.5 m to 4\.4 m but the wall is 4 m long/);
  assert.match(errorsOf(rooms({ doors: [{ wall: 'south', at: -1 }] })), /"at"/);
  assert.match(errorsOf(rooms({ doors: [{ wall: 'south', at: 1, width: 0.1 }] })), /at least 0\.3 m/);
  assert.match(errorsOf(rooms({ windows: [{ wall: 'north', at: 1 }, { wall: 'north', at: 1.5 }] })), /overlaps window on the same wall/);
  assert.match(errorsOf(rooms({ doors: [{ wall: 'south', at: 1, type: 'trapdoor' }] })), /"type"/);
  assert.match(errorsOf(rooms({ windows: [{ wall: 'north', at: 1, sill: 1 }] })), /unknown field "sill"/);
});

test('a door that is not on a wall is an error with a distance', () => {
  const rooms = (pos) => doc([room('A', [0, 0, 4, 3], { doors: [{ pos, width: 0.9 }] })]);
  assert.deepEqual(validate(rooms([2, 3])).errors, []);
  assert.deepEqual(validate(rooms([0, 1.5])).errors, []);
  const bad = errorsOf(rooms([2, 1.5]));
  assert.match(bad, /is not on a wall: \[2,1\.5\] is 1\.5 m from the nearest wall of A/);
  assert.match(errorsOf(doc([room('A', [0, 0, 4, 3], { doors: [{ pos: [2, 3], wall: 'south', at: 1 }] })])), /not both/);
  // A door near but not on the wall still fails.
  assert.match(errorsOf(rooms([2, 2.6])), /not on a wall/);
});

test('polygon walls are numbered from the first point, whatever way the corners run', () => {
  const cw = [[0, 0], [4, 0], [4, 3], [0, 3]];
  const ccw = [...cw].reverse();
  for (const points of [cw, ccw]) {
    const { model, errors } = compile(doc([{ name: 'P', points, doors: [{ wall: 1, at: 0.5, width: 0.9 }] }]));
    assert.deepEqual(errors, []);
    const o = model.plans[0].rooms[0].openings[0];
    // Wall 1 is the edge from point 1 to point 2 in the file's order.
    const a = points[0], b = points[1];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    assert.ok(G.distToSegment(o.mid, a, b).dist < 1e-9, 'door lies on wall 1');
    assert.ok(G.len(G.sub(o.mid, mid)) > 0, 'positioned by "at", not centred');
  }
  assert.match(errorsOf(doc([{ name: 'P', points: cw, doors: [{ wall: 5, at: 0 }] }])), /has 4 walls, so use a number from 1 to 4/);
  assert.match(errorsOf(doc([{ name: 'P', points: cw, doors: [{ wall: 'north', at: 0 }] }])), /wall 1 runs from point 1 to point 2/);
});

test('furniture: known types, positions, copies, chairs', () => {
  const f = (item) => doc([room('A', [0, 0, 6, 4], { furniture: [item] })]);
  assert.deepEqual(validate(f({ type: 'sofa', at: [0.5, 0.5] })).errors, []);
  assert.match(errorsOf(f({ type: 'throne', at: [0, 0] })), /"type" is "throne"; use one of: bed-single/);
  assert.match(errorsOf(f({ type: 'sofa' })), /"at" is required/);
  assert.match(errorsOf(f({ type: 'sofa', at: [1, 1], chairs: 2 })), /"chairs" works on/);
  assert.match(errorsOf(f({ type: 'table-round', at: [1, 1], chairs: 99 })), /"chairs"/);
  assert.match(errorsOf(f({ type: 'chair', at: [1, 1], repeat: [0, 3] })), /"repeat"/);
  assert.match(errorsOf(f({ type: 'chair', at: [1, 1], repeat: [30, 30] })), /limit is 400/);
  assert.match(errorsOf(f({ type: 'chair', at: [1, 1], direction: 'up' })), /"direction" works on stairs/);
  const out = validate(f({ type: 'bed-double', at: [5, 3] }));
  assert.deepEqual(out.errors, []);
  assert.match(out.warnings.join(), /reaches outside A/);
  // repeat makes copies; a quarter turn swaps width and depth for "at".
  const { model } = compile(f({ type: 'chair', at: [1, 1], size: [0.5, 0.5], repeat: [3, 2], gap: 0.1 }));
  assert.equal(model.plans[0].rooms[0].furniture.length, 6);
  const r = compile(f({ type: 'wardrobe', at: [1, 1], rotate: 90 })).model.plans[0].rooms[0].furniture[0];
  assert.equal(r.x + r.w / 2, 1 + 0.3, 'centre x after a quarter turn');
  assert.equal(r.y + r.h / 2, 1 + 0.9, 'centre y after a quarter turn');
});

test('areas are inside the walls: outer walls on the outside, thinner walls between rooms', () => {
  const one = compile(doc([room('A', [0, 0, 4, 3])])).model.plans[0].rooms[0];
  assert.ok(Math.abs(one.area - 3.8 * 2.8) < 1e-9, `got ${one.area}`);
  const two = compile(doc([room('A', [0, 0, 4, 3]), room('B', [4, 0, 3, 3])])).model.plans[0].rooms;
  assert.ok(Math.abs(two[0].area - (4 - 0.1 - 0.05) * 2.8) < 1e-9, `got ${two[0].area}`);
  assert.ok(Math.abs(two[1].area - (3 - 0.1 - 0.05) * 2.8) < 1e-9);
  const wide = compile(doc([room('A', [0, 0, 4, 3])], { walls: { outer: 0.4 } })).model.plans[0].rooms[0];
  assert.ok(Math.abs(wide.area - 3.6 * 2.6) < 1e-9);
  const bare = compile(doc([room('Deck', [0, 0, 4, 3], { walls: false })])).model.plans[0].rooms[0];
  assert.equal(bare.area, 12);
  // A polygon (an L) keeps its area to a clear rule: inset by half a wall on every edge.
  const L = compile(doc([{ name: 'L', points: [[0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4]] }])).model.plans[0].rooms[0];
  assert.ok(L.area < 12 && L.area > 10, `L area ${L.area}`);
});

test('feet: lengths convert, areas and lengths read back in feet', () => {
  const { model } = compile({ title: 'T', units: 'ft', rooms: [room('A', [0, 0, 12, 10])] });
  const r = model.plans[0].rooms[0];
  assert.ok(Math.abs(r.gross - 12 * 10 * 0.09290304) < 1e-6);
  assert.equal(fmtArea(r.gross, 'ft'), '120 ft²');
  assert.equal(fmtLength(3.81, 'ft'), '12′ 6″');
  assert.equal(fmtLength(3.6576, 'ft'), '12′');
  assert.equal(fmtLength(4.2, 'm'), '4.20 m');
  assert.equal(scaleLabel(48, 'ft'), '1/4″ = 1′-0″ (1:48)');
  assert.equal(scaleLabel(100, 'm'), '1:100');
  assert.match(errorsOf({ title: 'T', units: 'ft', scale: 100, rooms: [room('A', [0, 0, 12, 10])] }), /"scale" is 100; use "auto" or one of 1:16, 1:24/);
  assert.match(errorsOf({ title: 'T', scale: 96, rooms: [room('A', [0, 0, 12, 10])] }), /"scale" is 96; use "auto" or one of 1:20/);
});

test('scale: auto picks the largest standard scale that fits, and a scale that does not fit is an error', () => {
  const small = doc([room('A', [0, 0, 4, 3])]);
  const sheet = chooseSheet(compile(small).model);
  assert.equal(sheet.fits, true);
  assert.ok(METRIC_SCALES.includes(sheet.den));
  assert.equal(sheet.den, 25, 'a small plan fills the sheet at 1:25');
  const studio = chooseSheet(compile(load('studio-flat.yaml')).model);
  assert.equal(studio.den, 50);
  assert.equal(studio.orientation, 'landscape');
  const tall = chooseSheet(compile(doc([room('A', [0, 0, 5, 14])])).model);
  assert.equal(tall.orientation, 'portrait', 'a tall plan turns the sheet');
  assert.equal(chooseSheet(compile(small).model, { orientation: 'portrait' }).orientation, 'portrait');
  // A bigger paper allows a bigger scale.
  const mid = compile(doc([room('A', [0, 0, 11, 8])])).model;
  assert.ok(chooseSheet(mid, { paper: 'a3' }).den < chooseSheet(mid, { paper: 'a4' }).den);
  // Explicit scale.
  assert.deepEqual(validate(doc([room('A', [0, 0, 4, 3])], { scale: 50 })).errors, []);
  assert.deepEqual(validate(doc([room('A', [0, 0, 4, 3])], { scale: '1:50' })).errors, []);
  assert.match(errorsOf(doc([room('A', [0, 0, 20, 12])], { scale: 50 })), /does not fit A4 at 1:50\. The largest scale that fits A4 is 1:100/);
  assert.match(errorsOf(doc([room('A', [0, 0, 400, 300])])), /too large for A4 even at the smallest scale/);
  assert.match(errorsOf(doc([room('A', [0, 0, 4, 3])], { scale: 33 })), /"scale" is 33/);
  // Two floors share one scale.
  const cottage = chooseSheet(compile(load('two-floor-cottage.yaml')).model);
  assert.equal(cottage.den, 50);
  assert.ok(IMPERIAL_SCALES.includes(chooseSheet(compile(load('community-hall.yaml')).model).den));
});

test('render: one sheet per plan, true page size, scale and notes in the title block', () => {
  for (const theme of THEME_IDS) {
    for (const paper of PAPER_IDS) {
      const { html, info } = renderPlans(load('two-floor-cottage.yaml'), { theme, paper });
      const p = PAPERS[paper];
      assert.equal((html.match(/<section class="sheet /g) || []).length, 2);
      assert.match(html, new RegExp(`@page\\{size:(${p.w}|${p.h})mm (${p.h}|${p.w})mm;margin:0\\}`));
      assert.match(html, new RegExp(`theme-${theme}`));
      assert.match(html, /data-fit="pending"/);
      assert.match(html, /<title>Tern Cottage<\/title>/);
      assert.ok(html.includes(DISCLAIMER));
      assert.match(html, /Not a survey/);
      assert.equal(info.sheets, 2);
      assert.match(html, new RegExp(`>1:${info.denominator}<`));
    }
  }
});

test('render: the sheet draws walls, openings, labels with areas, dimensions, scale bar and north arrow', () => {
  const { html } = renderPlans(load('studio-flat.yaml'));
  for (const cls of ['wall-o', 'wall', 'win', 'door-leaf', 'door-arc', 'dim-text', 'sb-a', 'north-ring', 'tb-title', 'disclaimer', 'room k-kitchen']) {
    assert.ok(html.includes(`class="${cls}"`) || html.includes(`class="${cls} `), `class ${cls}`);
  }
  assert.match(html, />Kitchen<|>KITCHEN</);
  assert.match(html, /m²</);
  assert.match(html, />8\.20 m</, 'overall width, outside face to outside face');
  assert.match(html, />1:50</);
  assert.match(html, /NET AREA/);
});

test('render: options override the document; unknown theme or paper throws', () => {
  assert.match(renderPlans({ ...load('studio-flat.yaml'), theme: 'sketch' }).html, /class="sheet theme-sketch"/);
  assert.match(renderPlans({ ...load('studio-flat.yaml'), theme: 'sketch' }, { theme: 'mono' }).html, /class="sheet theme-mono"/);
  assert.throws(() => renderPlans(load('studio-flat.yaml'), { theme: 'neon' }), /unknown theme/);
  assert.throws(() => renderPlans(load('studio-flat.yaml'), { paper: 'a0' }), /unknown paper/);
  assert.throws(() => renderPlans(doc([room('A', [0, 0, 20, 12])], { scale: 50 })), /does not fit/);
  assert.throws(() => renderPlans({ title: 'T' }), /problem/);
  assert.doesNotMatch(renderPlans(load('studio-flat.yaml'), { webfonts: false }).html, /fonts\.googleapis/);
  assert.match(renderPlans(load('studio-flat.yaml')).html, /fonts\.googleapis/);
  assert.equal(renderPlans(load('studio-flat.yaml')).info.theme, 'estate');
  assert.equal(renderPlans(doc([room('A', [0, 0, 4, 3])])).info.theme, DEFAULT_THEME);
  assert.match(renderPlans(load('studio-flat.yaml'), { scale: 100 }).info.scale, /1:100/);
});

test('render: a plan always draws with the same numbers (no clock, no randomness)', () => {
  for (const f of examples) assert.equal(renderPlans(load(f)).html, renderPlans(load(f)).html, f);
});

test('preview: the first plan in each theme, with labels', () => {
  const html = renderPreview(load('two-floor-cottage.yaml'), { themes: THEME_IDS });
  assert.equal((html.match(/<figure class="preview">/g) || []).length, THEME_IDS.length);
  for (const id of THEME_IDS) assert.match(html, new RegExp(`${id} <span>· ${esc(THEMES[id].label)}`));
  assert.equal((renderPreview(load('studio-flat.yaml'), { themes: ['mono'] }).match(/<figure/g) || []).length, 1);
  assert.throws(() => renderPreview(load('studio-flat.yaml'), { themes: ['neon'] }), /unknown theme/);
});

test('right-to-left and non-Latin text', () => {
  assert.equal(textDir('مرحبا'), 'rtl');
  assert.equal(textDir('שלום'), 'rtl');
  assert.equal(textDir('123 hello'), 'ltr');
  assert.equal(langDir('ar'), 'rtl');
  assert.equal(langDir('fa-IR'), 'rtl');
  assert.equal(langDir('pt-BR'), 'ltr');
  const ar = doc([room('غرفة المعيشة', [0, 0, 5, 4], { furniture: [{ type: 'sofa', at: [1, 1], label: 'أريكة' }] }), room('المطبخ', [5, 0, 3, 4])], { title: 'شقة استوديو', subtitle: 'مثال خيالي', lang: 'ar' });
  assert.deepEqual(validate(ar).errors, []);
  const html = renderPlans(ar).html;
  assert.match(html, /<html lang="ar" dir="rtl"/);
  assert.match(html, /غرفة المعيشة/);
  assert.match(html, /<title>شقة استوديو<\/title>/);
  assert.match(html, /\.sheet svg\{[^}]*direction:ltr/, 'the drawing keeps its own layout');
  const mixed = doc([room('Спальня', [0, 0, 4, 3]), room('寝室', [4, 0, 3, 3]), room('Café – Zürich', [0, 3, 7, 3])], { title: 'Квартира · 部屋 · Ünal' });
  assert.deepEqual(validate(mixed).errors, []);
  const out = renderPlans(mixed, { theme: 'nordic' }).html;
  for (const s of ['Спальня', '寝室', 'Café – Zürich', 'Квартира']) assert.ok(out.includes(s), s);
});

test('a label near a wall may only grow as wide as its short side allows', () => {
  const nameAt = (x) => {
    const html = renderPlans(doc([room('Den', [0, 0, 6, 3], { label_at: [x, 1.5] })]), { theme: 'estate' }).html;
    const tag = html.match(/<text class="name"[^>]*>/)[0];
    return { x: Number(tag.match(/ x="([\d.]+)"/)[1]), max: Number(tag.match(/data-max="([\d.]+)"/)[1]) };
  };
  const middle = nameAt(3);
  const nearWall = nameAt(1);
  const mmPerMetre = (middle.x - nearWall.x) / 2;
  assert.ok(nearWall.max < 2 * mmPerMetre, `${nearWall.max} mm is wider than the wall allows`);
  assert.ok(middle.max > nearWall.max);
});

test('labels survive odd names: very long, one letter, many words', () => {
  const names = ['x', 'A room with an extremely long name that cannot fit its walls', 'Utility cupboard and boiler room'];
  for (const name of names) {
    for (const theme of THEME_IDS) {
      const html = renderPlans(doc([room(name, [0, 0, 2.4, 1.6])]), { theme }).html;
      assert.match(html, /class="name"/, `${theme}: ${name.slice(0, 20)}`);
    }
  }
});

test('the skill copy of the schema matches schema/, and both match the engine', () => {
  const a = fs.readFileSync(path.join(root, 'schema/floorplan-md.schema.json'), 'utf8');
  const b = fs.readFileSync(path.join(root, 'skills/floorplan-md/schema.json'), 'utf8');
  assert.equal(b, a, 'copy schema/floorplan-md.schema.json to skills/floorplan-md/schema.json');
  const s = JSON.parse(a);
  const d = s.$defs;
  assert.deepEqual(s.properties.theme.enum, THEME_IDS);
  assert.deepEqual(s.properties.paper.enum, PAPER_IDS);
  assert.deepEqual(s.properties.orientation.enum, ORIENTATIONS);
  assert.deepEqual(s.required, REQUIRED);
  assert.deepEqual(Object.keys(s.properties).sort(), [...TOP_FIELDS].sort());
  assert.deepEqual(Object.keys(d.room.properties).sort(), [...ROOM_FIELDS].sort());
  assert.deepEqual(Object.keys(d.door.properties).sort(), [...DOOR_FIELDS].sort());
  assert.deepEqual(Object.keys(d.window.properties).sort(), [...WINDOW_FIELDS].sort());
  assert.deepEqual(Object.keys(d.furniture.properties).sort(), [...FURNITURE_FIELDS].sort());
  assert.deepEqual(d.room.properties.kind.enum, KINDS);
  assert.deepEqual(d.door.properties.type.enum, DOOR_TYPES);
  assert.deepEqual(d.furniture.properties.type.enum, FURNITURE_TYPES);
  assert.equal(s.properties.title.maxLength, LIMITS.title);
  assert.equal(s.properties.subtitle.maxLength, LIMITS.subtitle);
  assert.equal(s.properties.drawn_by.maxLength, LIMITS.drawn_by);
  assert.equal(d.room.properties.name.maxLength, LIMITS.roomName);
  assert.equal(d.furniture.properties.label.maxLength, LIMITS.label);
});

test('every theme has an id, label, mood, fonts, metrics and scoped CSS for every part of a sheet', () => {
  const parts = ['paper', 'frame', 'room', 'f', 'fl', 'fd', 'fw', 'rug', 'flabel', 'wall-o', 'wall', 'win', 'win-glass', 'door-leaf', 'door-arc', 'name', 'area', 'dims', 'dim', 'dim-text', 'tb-bg', 'tb-line', 'tb-kicker', 'tb-title', 'tb-sub', 'tb-plan', 'tb-key', 'tb-val', 'tb-big', 'tb-small', 'disclaimer', 'sb-a', 'sb-b', 'sb-text', 'north-ring', 'north-a', 'north-b', 'north-n'];
  assert.equal(THEME_IDS.length, 5);
  for (const [id, t] of Object.entries(THEMES)) {
    assert.equal(t.id, id);
    for (const k of ['label', 'mood', 'css']) assert.equal(typeof t[k], 'string', `${id}.${k}`);
    assert.ok(Array.isArray(t.fonts) && t.fonts.length >= 1);
    for (const k of ['nameSize', 'charW', 'tracking', 'numW', 'titleCharW']) assert.equal(typeof t.metrics[k], 'number', `${id}.metrics.${k}`);
    for (const rule of t.css.split('}').map((r) => r.trim()).filter(Boolean)) {
      assert.match(rule, new RegExp(`^\\.theme-${id}[ {]`), `${id}: scope every rule to .theme-${id}: ${rule.slice(0, 60)}`);
    }
    for (const p of parts) assert.ok(t.css.includes(`.theme-${id} .${p}{`), `${id} styles .${p}`);
    for (const kind of KINDS) assert.ok(t.css.includes(`.theme-${id} .k-${kind}{`), `${id} tints ${kind}`);
  }
  // Five different type pairings: no two themes share a font list.
  const sets = THEME_IDS.map((id) => THEMES[id].fonts.join('|'));
  assert.equal(new Set(sets).size, 5);
});

test('the docs list every furniture type, theme, paper and door type', () => {
  const schemaMd = fs.readFileSync(path.join(root, 'skills/floorplan-md/references/schema.md'), 'utf8');
  const themesMd = fs.readFileSync(path.join(root, 'skills/floorplan-md/references/themes.md'), 'utf8');
  for (const t of FURNITURE_TYPES) assert.ok(schemaMd.includes(`\`${t}\``), `schema.md lists ${t}`);
  for (const id of THEME_IDS) {
    assert.ok(themesMd.includes(`\`${id}\``), `themes.md lists ${id}`);
    assert.ok(schemaMd.includes(`\`${id}\``), `schema.md lists ${id}`);
  }
  for (const p of PAPER_IDS) assert.ok(schemaMd.includes(`\`${p}\``), `schema.md lists ${p}`);
  for (const t of DOOR_TYPES) assert.ok(schemaMd.includes(`\`${t}\``), `schema.md lists ${t}`);
  for (const k of KINDS) assert.ok(schemaMd.includes(`\`${k}\``), `schema.md lists kind ${k}`);
  assert.equal(FURNITURE_TYPES.length, 31, 'the changelog and site say 31 furniture symbols');
});

test('geometry helpers', () => {
  const sq = [[0, 0], [4, 0], [4, 3], [0, 3]];
  assert.equal(G.signedArea(sq), 12);
  assert.equal(G.signedArea([...sq].reverse()), -12);
  assert.deepEqual(G.centroid(sq), [2, 1.5]);
  assert.equal(G.insideOrOn([2, 1], sq), true);
  assert.equal(G.insideOrOn([5, 1], sq), false);
  assert.equal(G.strictlyInside([4, 1], sq, 0.01), false);
  assert.ok(Math.abs(G.signedArea(G.inset(sq, 0.1)) - 3.8 * 2.8) < 1e-9);
  assert.deepEqual(G.subtractIntervals([[0, 10]], [[2, 3], [5, 6]]), [[0, 2], [3, 5], [6, 10]]);
  assert.deepEqual(G.unionIntervals([[0, 2], [1, 3], [5, 6]]), [[0, 3], [5, 6]]);
  assert.deepEqual(G.intersectIntervals([[0, 4]], [[2, 9]]), [[2, 4]]);
  assert.equal(G.properCross([0, 0], [2, 2], [0, 2], [2, 0]), true);
  assert.equal(G.properCross([0, 0], [1, 0], [1, 0], [2, 0]), false);
  assert.ok(Math.abs(G.overlapArea(sq, [[3, 1], [7, 1], [7, 4], [3, 4]]) - 2) < 0.1);
});
