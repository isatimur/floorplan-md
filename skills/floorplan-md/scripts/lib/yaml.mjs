// A small YAML reader with no dependencies. It reads the part of YAML that
// floor plan files use: block maps and lists, inline [lists] and {maps},
// quoted and plain text, numbers, true/false/null, comments, and | or > blocks.
// It does not read anchors, tags or multiple documents. JSON files also parse.

export class YamlError extends Error {}

const NUMBER = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;
const MAX_DEPTH = 40;

function fail(line, msg) {
  throw new YamlError(`line ${line}: ${msg}`);
}

/** Remove a trailing comment: a # that starts the line or follows a space, outside quotes. */
function stripComment(s) {
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (q === '"' && c === '\\') i++;
      else if (c === q) {
        if (q === "'" && s[i + 1] === "'") i++;
        else q = null;
      }
    } else if (c === '"' || c === "'") {
      // A quote opens a string only at the start of a value or key, not inside a word like don't.
      if (i === 0 || /[\s[{,:-]/.test(s[i - 1])) q = c;
    } else if (c === '#' && (i === 0 || /\s/.test(s[i - 1]))) return s.slice(0, i);
  }
  return s;
}

function unquote(s, line) {
  if (s[0] === "'") return s.slice(1, -1).replace(/''/g, "'");
  const body = s.slice(1, -1);
  return body.replace(/\\(u[0-9a-fA-F]{4}|.)/g, (m, e) => {
    if (e[0] === 'u' && e.length === 5) return String.fromCharCode(parseInt(e.slice(1), 16));
    const map = { n: '\n', t: '\t', r: '\r', '"': '"', '\\': '\\', '/': '/', 0: '\0' };
    if (e in map) return map[e];
    return fail(line, `unknown escape \\${e} in a quoted string`);
  });
}

/** A scalar: quoted text, null, true, false, a number, or plain text. */
export function scalar(raw, line = 0) {
  const s = raw.trim();
  if (s === '') return null;
  if ((s[0] === '"' && s.length > 1 && s.endsWith('"')) || (s[0] === "'" && s.length > 1 && s.endsWith("'"))) return unquote(s, line);
  if (s[0] === '"' || s[0] === "'") fail(line, `the quote in ${s.slice(0, 30)} is never closed`);
  if (s === '~' || s === 'null' || s === 'Null' || s === 'NULL') return null;
  if (s === 'true' || s === 'True') return true;
  if (s === 'false' || s === 'False') return false;
  if (NUMBER.test(s)) return Number(s);
  return s;
}

/** Parse an inline [list] or {map}. `s` must hold the whole value. */
function parseFlow(s, line) {
  let i = 0;
  const ws = () => {
    while (i < s.length && /\s/.test(s[i])) i++;
  };
  const quoted = () => {
    const q = s[i];
    const start = i++;
    while (i < s.length && s[i] !== q) {
      if (q === '"' && s[i] === '\\') i++;
      else if (q === "'" && s[i] === "'" && s[i + 1] === "'") i++;
      i++;
    }
    if (i >= s.length) fail(line, 'a quoted string in [...] or {...} is never closed');
    i++;
    return unquote(s.slice(start, i), line);
  };
  const plain = (stops) => {
    const start = i;
    while (i < s.length && !stops.includes(s[i])) {
      if (s[i] === ':' && /^[\s,\]}]?$/.test(s[i + 1] ?? '')) break;
      i++;
    }
    return scalar(s.slice(start, i), line);
  };
  const value = (depth) => {
    if (depth > MAX_DEPTH) fail(line, 'brackets nest too deep');
    ws();
    if (i >= s.length) fail(line, 'a [ or { is never closed');
    if (s[i] === '[') {
      i++;
      const list = [];
      ws();
      while (s[i] !== ']') {
        list.push(value(depth + 1));
        ws();
        if (s[i] === ',') {
          i++;
          ws();
        } else if (s[i] !== ']') fail(line, `expected , or ] in a list but found "${s[i] ?? 'end of line'}"`);
      }
      i++;
      return list;
    }
    if (s[i] === '{') {
      i++;
      const map = {};
      ws();
      while (s[i] !== '}') {
        ws();
        const key = s[i] === '"' || s[i] === "'" ? quoted() : String(plain(':,}'));
        ws();
        if (s[i] !== ':') fail(line, `expected : after the key "${key}"`);
        i++;
        if (key === '__proto__') fail(line, 'the key __proto__ is not allowed');
        map[key] = value(depth + 1);
        ws();
        if (s[i] === ',') {
          i++;
          ws();
        } else if (s[i] !== '}') fail(line, `expected , or } in a map but found "${s[i] ?? 'end of line'}"`);
      }
      i++;
      return map;
    }
    if (s[i] === '"' || s[i] === "'") return quoted();
    return plain(',]}');
  };
  const out = value(0);
  ws();
  if (i < s.length) fail(line, `unexpected text after the closing bracket: ${s.slice(i, i + 20)}`);
  return out;
}

function flowDepth(s) {
  let depth = 0;
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (q === '"' && c === '\\') i++;
      else if (c === q) q = null;
    } else if (c === '"' || c === "'") q = c;
    else if (c === '[' || c === '{') depth++;
    else if (c === ']' || c === '}') depth--;
  }
  return depth;
}

/** Split "key: rest" into { key, rest }, or null when the text is not a map entry. */
function splitKey(text) {
  if (/^[[{]/.test(text)) return null;
  let end = -1;
  let key;
  if (text[0] === '"' || text[0] === "'") {
    const q = text[0];
    let i = 1;
    while (i < text.length && text[i] !== q) {
      if (q === '"' && text[i] === '\\') i++;
      else if (q === "'" && text[i] === "'" && text[i + 1] === "'") i++;
      i++;
    }
    if (i >= text.length) return null;
    let j = i + 1;
    while (text[j] === ' ') j++;
    if (text[j] !== ':' || !(j + 1 === text.length || text[j + 1] === ' ')) return null;
    key = text.slice(0, i + 1);
    end = j;
    return { key, quoted: true, rest: text.slice(end + 1).trim() };
  }
  for (let i = 0; i < text.length; i++) {
    if (text[i] === ':' && (i + 1 === text.length || text[i + 1] === ' ')) {
      end = i;
      break;
    }
  }
  if (end <= 0) return null;
  return { key: text.slice(0, end).trim(), quoted: false, rest: text.slice(end + 1).trim() };
}

const isDash = (t) => t === '-' || t.startsWith('- ');

/** Parse YAML (or JSON) text into plain values. Throws YamlError with a line number. */
export function parseYaml(text) {
  const src = String(text).replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  if (src.length > 2_000_000) throw new YamlError('the file is larger than 2 MB');
  const raw = src.split('\n');
  const items = [];
  let started = false;
  for (let n = 0; n < raw.length; n++) {
    const full = raw[n];
    if (/^\s*(#|$)/.test(full)) continue;
    if (/^ *\t/.test(full)) fail(n + 1, 'indent with spaces, not tabs');
    const body = stripComment(full).replace(/\s+$/, '');
    if (/^---\s*$/.test(body)) {
      if (started) fail(n + 1, 'one document per file');
      continue;
    }
    started = true;
    items.push({ indent: body.length - body.trimStart().length, text: body.trimStart(), n: n + 1 });
  }
  if (!items.length) return null;

  let at = 0;
  const peek = () => items[at];

  /** Read an inline value at items[at]. Joins following lines while a [ or { stays open. Leaves `at` on the last line used. */
  function inlineValue(rest, ln) {
    let s = rest;
    if (s[0] === '[' || s[0] === '{') {
      while (flowDepth(s) > 0) {
        const next = items[++at];
        if (!next) fail(ln.n, 'a [ or { is never closed');
        s += ' ' + next.text;
      }
      return parseFlow(s, ln.n);
    }
    return scalar(s, ln.n);
  }

  /** The lines after a "key: |" line, indented deeper than the key. Leaves `at` on the last line used. */
  function blockScalar(style, parentIndent, ln) {
    const parts = [];
    let k = ln.n; // 0-based index of the raw line after the key
    let indent = null;
    for (; k < raw.length; k++) {
      const r = raw[k];
      if (r.trim() === '') {
        parts.push('');
        continue;
      }
      const ind = r.length - r.trimStart().length;
      if (ind <= parentIndent) break;
      if (indent === null) indent = ind;
      parts.push(r.slice(Math.min(indent, ind)));
    }
    while (parts.length && parts[parts.length - 1] === '') parts.pop();
    while (items[at + 1] && items[at + 1].n - 1 < k) at++;
    const joined = style[0] === '>' ? parts.join(' ').replace(/ {2,}/g, ' ') : parts.join('\n');
    return style.includes('-') ? joined : joined + '\n';
  }

  function parseBlock(depth) {
    if (depth > MAX_DEPTH) fail(peek().n, 'the file nests too deep');
    const first = peek();
    if (isDash(first.text)) return parseSeq(first.indent, depth);
    if (splitKey(first.text)) return parseMap(first.indent, depth);
    const v = inlineValue(first.text, first);
    at++;
    return v;
  }

  function parseNested(parentIndent, allowSameIndentSeq, depth) {
    const next = peek();
    if (next && next.indent > parentIndent) return parseBlock(depth + 1);
    if (next && allowSameIndentSeq && next.indent === parentIndent && isDash(next.text)) return parseSeq(next.indent, depth + 1);
    return null;
  }

  function parseSeq(indent, depth) {
    const list = [];
    while (at < items.length) {
      const ln = items[at];
      if (ln.indent < indent) break;
      if (ln.indent > indent) fail(ln.n, 'this line is indented more than the list items above it');
      if (!isDash(ln.text)) break;
      const rest = ln.text.slice(1).trimStart();
      if (rest === '') {
        at++;
        list.push(parseNested(indent, false, depth));
      } else if (splitKey(rest)) {
        // "- key: value" starts a map whose keys line up with the first key.
        items[at] = { indent: indent + (ln.text.length - rest.length), text: rest, n: ln.n };
        list.push(parseMap(items[at].indent, depth + 1));
      } else {
        list.push(inlineValue(rest, ln));
        at++;
      }
    }
    return list;
  }

  function parseMap(indent, depth) {
    const map = {};
    while (at < items.length) {
      const ln = items[at];
      if (ln.indent < indent) break;
      if (ln.indent > indent) fail(ln.n, 'this line is indented more than the keys above it');
      if (isDash(ln.text)) break;
      const kv = splitKey(ln.text);
      if (!kv) fail(ln.n, `expected "key: value" but found "${ln.text.slice(0, 40)}"`);
      const key = kv.quoted ? unquote(kv.key, ln.n) : kv.key;
      if (key === '__proto__') fail(ln.n, 'the key __proto__ is not allowed');
      if (Object.prototype.hasOwnProperty.call(map, key)) fail(ln.n, `the key "${key}" appears twice`);
      const rest = kv.rest;
      if (rest === '') {
        at++;
        map[key] = parseNested(indent, true, depth);
      } else if (/^[|>][+-]?$/.test(rest)) {
        map[key] = blockScalar(rest, indent, ln);
        at++;
      } else {
        map[key] = inlineValue(rest, ln);
        at++;
      }
    }
    return map;
  }

  const value = parseBlock(0);
  if (at < items.length) fail(items[at].n, 'this line does not belong to the structure above it (check the indent)');
  return value;
}
