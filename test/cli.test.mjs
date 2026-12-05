// CLI tests: run the real entry point as a user would and check exit codes and files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSION } from '../skills/floorplan-md/scripts/floorplan-md.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(root, 'cli', 'floorplan-md.mjs');
const ENGINE = path.join(root, 'skills', 'floorplan-md', 'scripts', 'floorplan-md.mjs');
const example = path.join(root, 'examples', 'studio-flat.yaml');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'floorplan-md-cli-'));
const run = (args, bin = CLI) => spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8', cwd: tmp });
const write = (name, value) => {
  const p = path.join(tmp, name);
  fs.writeFileSync(p, typeof value === 'string' ? value : JSON.stringify(value));
  return p;
};

test('help and version', () => {
  const r = run(['help']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Usage:/);
  assert.match(r.stdout, /not a survey/);
  assert.equal(run([]).status, 0);
  assert.equal(run(['--version']).stdout.trim(), VERSION);
});

test('the wrapper and the engine inside the skill give the same result', () => {
  assert.equal(run(['themes'], ENGINE).stdout, run(['themes']).stdout);
  const list = JSON.parse(run(['themes', '--json']).stdout);
  assert.equal(list.length, 5);
  assert.ok(list.every((t) => t.id && t.label && t.mood));
});

test('validate: ok exits 0 and says what fits; a bad file exits 1 and lists every problem', () => {
  const ok = run(['validate', example]);
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /is valid: 1 plan, 5 rooms; it fits A4 landscape at 1:50/);
  const bad = run(['validate', write('bad.yaml', 'title: T\ntheme: neon\nextra: 1\nrooms:\n  - name: A\n    rect: [0, 0, 4, 3]\n  - name: B\n    rect: [2, 0, 4, 3]\n')]);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /3 problems/);
  assert.match(bad.stderr, /unknown field "extra"/);
  assert.match(bad.stderr, /"A" overlaps "B"/);
  const broken = run(['validate', write('broken.yaml', 'title: T\nrooms: [\n')]);
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /is not valid YAML: line \d+/);
  assert.match(run(['validate', 'missing.yaml']).stderr, /no such file/);
  const bom = run(['validate', write('bom.yaml', '﻿title: T\nrooms:\n  - { name: A, rect: [0, 0, 4, 3] }\n')]);
  assert.equal(bom.status, 0, bom.stderr);
  const json = run(['validate', write('plan.json', { title: 'T', rooms: [{ name: 'A', rect: [0, 0, 4, 3] }] })]);
  assert.equal(json.status, 0, json.stderr);
});

test('validate: a door off the wall and an unclosed polygon fail with a fix', () => {
  const door = run(['validate', write('door.yaml', 'title: T\nrooms:\n  - name: A\n    rect: [0, 0, 4, 3]\n    doors:\n      - { pos: [2, 1.5] }\n')]);
  assert.equal(door.status, 1);
  assert.match(door.stderr, /is not on a wall/);
  const poly = run(['validate', write('poly.yaml', 'title: T\nrooms:\n  - name: A\n    points: [[0, 0], [4, 0], [4, 3], [0, 3], [0, 0.01]]\n')]);
  assert.equal(poly.status, 1);
  assert.match(poly.stderr, /does not close/);
});

test('validate: warnings print but do not fail', () => {
  const r = run(['validate', write('warn.yaml', 'title: T\nrooms:\n  - name: A\n    rect: [0, 0, 4, 3]\n    furniture:\n      - { type: sofa, at: [3.5, 2.5] }\n')]);
  assert.equal(r.status, 0);
  assert.match(r.stderr, /warning: .*reaches outside A/);
});

test('render writes the HTML file; theme, paper, orientation and scale flags apply', () => {
  const out = path.join(tmp, 'out', 'plan.html');
  const r = run(['render', example, '--theme', 'blueprint', '--paper', 'letter', '--orientation', 'portrait', '--scale', '1:75', '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /theme blueprint, US Letter portrait, scale 1:75, 1 sheet/);
  const html = fs.readFileSync(out, 'utf8');
  assert.match(html, /class="sheet theme-blueprint"/);
  assert.match(html, /@page\{size:215\.9mm 279\.4mm/);
});

test('render defaults the output next to the input file', () => {
  const input = write('note.yaml', 'title: T\nrooms:\n  - { name: A, rect: [0, 0, 4, 3] }\n');
  assert.equal(run(['render', input]).status, 0);
  assert.ok(fs.existsSync(path.join(tmp, 'note.html')));
  assert.ok(fs.existsSync(input), 'keeps the input');
});

test('render with a scale that does not fit exits 1 and says what does', () => {
  const r = run(['render', write('big.yaml', 'title: T\nrooms:\n  - { name: A, rect: [0, 0, 20, 12] }\n'), '--scale', '1:50']);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /does not fit A4 at 1:50\. The largest scale that fits A4 is 1:100/);
});

test('preview renders the chosen themes, three by default', () => {
  const out = path.join(tmp, 'prev.html');
  const r = run(['preview', example, '--themes', 'blueprint,mono', '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal((fs.readFileSync(out, 'utf8').match(/<figure/g) || []).length, 2);
  const out3 = path.join(tmp, 'prev3.html');
  assert.equal(run(['preview', example, '--out', out3]).status, 0);
  assert.equal((fs.readFileSync(out3, 'utf8').match(/<figure/g) || []).length, 3);
});

test('usage errors exit 2', () => {
  assert.equal(run(['bogus']).status, 2);
  assert.equal(run(['render']).status, 2);
  assert.equal(run(['render', example, '--theme', 'neon']).status, 2);
  assert.equal(run(['render', example, '--paper']).status, 2);
  assert.equal(run(['render', example, '--scale', '1:33']).status, 2);
  assert.equal(run(['render', example, '--orientation', 'upside-down']).status, 2);
  assert.equal(run(['preview', example, '--themes', 'blueprint,neon']).status, 2);
  assert.equal(run(['pdf']).status, 2);
});

test('pdf of a missing file exits 1 with a clear message', () => {
  const r = run(['pdf', 'nope.html']);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no such file/);
});
