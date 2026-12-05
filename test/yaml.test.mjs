// The small YAML reader: the parts plan files use, and clear errors for the rest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseYaml, YamlError } from '../skills/floorplan-md/scripts/lib/yaml.mjs';

test('maps, lists, and nested lists of maps', () => {
  const v = parseYaml(`
title: Flat
units: m
rooms:
  - name: Kitchen
    rect: [0, 0, 3, 2.5]
    doors:
      - { wall: west, at: 0.5 }
  - name: Hall
    rect: [3, 0, 2, 2.5]
`);
  assert.deepEqual(v, {
    title: 'Flat',
    units: 'm',
    rooms: [
      { name: 'Kitchen', rect: [0, 0, 3, 2.5], doors: [{ wall: 'west', at: 0.5 }] },
      { name: 'Hall', rect: [3, 0, 2, 2.5] },
    ],
  });
});

test('scalars: numbers, booleans, null, quoted text and text with colons', () => {
  const v = parseYaml(`a: 12\nb: -0.5\nc: true\nd: false\ne: null\nf: ~\ng: "12"\nh: 'it''s'\ni: 1:100\nj: 10:00 to 12:00\nk: 2026-03-01\nl: "a # b" # comment\nm: don't`);
  assert.deepEqual(v, { a: 12, b: -0.5, c: true, d: false, e: null, f: null, g: '12', h: "it's", i: '1:100', j: '10:00 to 12:00', k: '2026-03-01', l: 'a # b', m: "don't" });
});

test('comments, blank lines, a leading --- and a BOM are ignored', () => {
  const v = parseYaml('\uFEFF---\n# top\n\nx: 1 # one\n\n# between\ny: [1, 2] # two\n');
  assert.deepEqual(v, { x: 1, y: [1, 2] });
});

test('inline lists and maps nest, run over several lines, and allow a trailing comma', () => {
  const v = parseYaml(`points: [[0, 0], [4, 0],\n  [4, 3], [0, 3],]\nm: {a: [1, {b: 2}], "c d": 'x'}`);
  assert.deepEqual(v, { points: [[0, 0], [4, 0], [4, 3], [0, 3]], m: { a: [1, { b: 2 }], 'c d': 'x' } });
});

test('block text with | and >', () => {
  assert.deepEqual(parseYaml('note: |\n  one\n  two\nafter: 1'), { note: 'one\ntwo\n', after: 1 });
  assert.deepEqual(parseYaml('note: >-\n  one\n  two\nafter: 1'), { note: 'one two', after: 1 });
});

test('a list at the same indent as its key, and a list of plain values', () => {
  assert.deepEqual(parseYaml('x:\n- 1\n- two\n- [3]\ny: 1'), { x: [1, 'two', [3]], y: 1 });
});

test('JSON parses as YAML', () => {
  const doc = { title: 'T', units: 'ft', rooms: [{ name: 'A "q"', rect: [0, 0, 1, 2.5], walls: false }], n: null };
  assert.deepEqual(parseYaml(JSON.stringify(doc, null, 2)), doc);
  assert.deepEqual(parseYaml(JSON.stringify(doc)), doc);
});

test('errors carry a line number and say what is wrong', () => {
  const bad = (text, re) => assert.throws(() => parseYaml(text), (e) => e instanceof YamlError && re.test(e.message), text);
  bad('a: 1\na: 2', /line 2: the key "a" appears twice/);
  bad('a:\n\t- 1', /line 2: indent with spaces, not tabs/);
  bad('x: [1, 2', /line 1: a \[ or \{ is never closed/);
  bad('a: 1\n  b: 2', /line 2: this line is indented more than the keys above it/);
  bad('a: "open', /line 1: the quote/);
  bad('a: 1\n---\nb: 2', /one document per file/);
  bad('__proto__: 1', /__proto__ is not allowed/);
  bad('a: "\\q"', /unknown escape/);
  bad('just words here\nx: 1', /does not belong|expected/);
  assert.equal(parseYaml(''), null);
  assert.equal(parseYaml('# only a comment\n'), null);
});

test('a hostile key cannot reach the prototype', () => {
  const v = parseYaml('{"a": 1}');
  assert.equal(Object.getPrototypeOf(v), Object.prototype);
  assert.equal({}.polluted, undefined);
});

test('deep nesting is refused, not a stack overflow', () => {
  assert.throws(() => parseYaml('x: ' + '['.repeat(200) + ']'.repeat(200)), YamlError);
});
