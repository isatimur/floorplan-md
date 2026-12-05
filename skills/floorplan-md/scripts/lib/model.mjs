// Read a floor plan document, check it, and build the model the renderer draws.
// One pass does both jobs: every problem found becomes a message that says how to fix it.
// Inside the model every length is in metres, x runs right and y runs down the page.

import { THEME_IDS } from '../themes/index.mjs';
import { PAPER_IDS, ORIENTATIONS } from './papers.mjs';
import { UNITS, toMetres, inUnits, scalesFor, ALL_SCALES } from './units.mjs';
import { FURNITURE, FURNITURE_TYPES, CHAIR_TYPES } from './furniture.mjs';
import { charCount } from './text.mjs';
import * as G from './geom.mjs';

export const KINDS = ['living', 'bedroom', 'kitchen', 'dining', 'bath', 'hall', 'office', 'storage', 'outdoor', 'public', 'other'];
export const LIMITS = { title: 120, subtitle: 120, drawn_by: 60, date: 40, revision: 20, planName: 60, roomName: 60, label: 40 };
export const MAX = { plans: 6, rooms: 60, openings: 40, furniture: 120, instances: 1500, coord: 10000 };
export const TOP_FIELDS = ['$schema', 'title', 'subtitle', 'units', 'scale', 'paper', 'orientation', 'theme', 'lang', 'north', 'walls', 'drawn_by', 'date', 'revision', 'rooms', 'plans'];
export const PLAN_FIELDS = ['name', 'rooms'];
export const ROOM_FIELDS = ['name', 'kind', 'rect', 'points', 'walls', 'show_area', 'label_at', 'doors', 'windows', 'furniture'];
export const DOOR_FIELDS = ['wall', 'at', 'pos', 'width', 'type', 'swing', 'hinge'];
export const WINDOW_FIELDS = ['wall', 'at', 'pos', 'width'];
export const FURNITURE_FIELDS = ['type', 'at', 'size', 'rotate', 'label', 'chairs', 'repeat', 'gap', 'direction'];
export const DOOR_TYPES = ['single', 'double', 'sliding', 'opening'];
export const SIDES = ['north', 'east', 'south', 'west'];
export const DEFAULTS = { wallOuter: 0.2, wallInner: 0.1, door: 0.9, window: 1.2, north: 0 };
const LANG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
const SIDE_INDEX = { north: 0, n: 0, east: 1, e: 1, south: 2, s: 2, west: 3, w: 3 };
const NAME_KINDS = [
  [/bed|nursery|master|guest room|dorm|sleep/i, 'bedroom'],
  [/kitchen|galley|pantry|scullery|cook|prep/i, 'kitchen'],
  [/bath|shower|wc|toilet|cloak|ensuite|en-suite|restroom|washroom|lavatory/i, 'bath'],
  [/main hall|community hall|event|stage|auditorium|bar\b|counter|shop floor|gallery/i, 'public'],
  [/dining|caf[eé]|seating|restaurant|canteen/i, 'dining'],
  [/living|lounge|sitting|studio|salon|parlou?r|family room|snug|den\b/i, 'living'],
  [/hall\b|entry|lobby|corridor|landing|porch|foyer|vestibule|passage|reception/i, 'hall'],
  [/office|study|workshop|library|desk/i, 'office'],
  [/store|cupboard|closet|wardrobe|utility|laundry|boiler|plant room|larder|cellar/i, 'storage'],
  [/garden|terrace|patio|balcony|yard|deck|courtyard|veranda/i, 'outdoor'],
];

/** The kind of room: the one the file names, or a guess from the room name. */
export function guessKind(name) {
  for (const [re, kind] of NAME_KINDS) if (re.test(name)) return kind;
  return 'other';
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const slug = (s) => String(s).replace(/\s+/g, ' ').trim();

/** Check a document and build the model. Returns { errors, warnings, model }. */
export function compile(doc) {
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(m);
  const warn = (m) => warnings.push(m);
  if (!isObj(doc)) {
    err('the file must hold one map of fields (title, rooms, and so on)');
    return { errors, warnings, model: null };
  }

  const unknown = (obj, allowed, where) => {
    for (const key of Object.keys(obj)) {
      if (!allowed.includes(key)) err(`${where}: unknown field "${key}" (allowed: ${allowed.filter((k) => k !== '$schema').join(', ')})`);
    }
  };
  const text = (obj, key, max, where, { required = false } = {}) => {
    const v = obj[key];
    if (v === undefined || v === null) {
      if (required) err(`${where}: "${key}" is required`);
      return undefined;
    }
    if (typeof v !== 'string') {
      err(`${where}: "${key}" must be text`);
      return undefined;
    }
    if (required && v.trim() === '') err(`${where}: "${key}" must not be empty`);
    if (charCount(v) > max) err(`${where}: "${key}" has ${charCount(v)} characters; the limit is ${max}`);
    return v;
  };
  const enumOf = (obj, key, list, where, fallback) => {
    const v = obj[key];
    if (v === undefined || v === null) return fallback;
    if (typeof v !== 'string' || !list.includes(v)) {
      err(`${where}: "${key}" is ${JSON.stringify(v)}; use one of: ${list.join(', ')}`);
      return fallback;
    }
    return v;
  };
  const number = (v, label, { min = -MAX.coord, max = MAX.coord, positive = false } = {}) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      err(`${label} must be a number (got ${JSON.stringify(v)})`);
      return undefined;
    }
    if (positive && v <= 0) {
      err(`${label} must be more than 0 (got ${v})`);
      return undefined;
    }
    if (v < min || v > max) {
      err(`${label} is ${v}; keep it between ${min} and ${max}`);
      return undefined;
    }
    return v;
  };
  const pair = (v, label, opts) => {
    if (!Array.isArray(v) || v.length !== 2) {
      err(`${label} must be two numbers like [1.5, 2]`);
      return undefined;
    }
    const a = number(v[0], `${label}[0]`, opts);
    const b = number(v[1], `${label}[1]`, opts);
    return a === undefined || b === undefined ? undefined : [a, b];
  };

  // Top-level fields.
  unknown(doc, TOP_FIELDS, 'the file');
  if (doc.$schema !== undefined && typeof doc.$schema !== 'string') err('"$schema" must be text');
  const title = text(doc, 'title', LIMITS.title, 'the file', { required: true });
  const subtitle = text(doc, 'subtitle', LIMITS.subtitle, 'the file');
  const drawnBy = text(doc, 'drawn_by', LIMITS.drawn_by, 'the file');
  const date = text(doc, 'date', LIMITS.date, 'the file');
  const revision = text(doc, 'revision', LIMITS.revision, 'the file');
  const units = enumOf(doc, 'units', UNITS, 'the file', 'm');
  const paper = enumOf(doc, 'paper', PAPER_IDS, 'the file', undefined);
  const orientation = enumOf(doc, 'orientation', ORIENTATIONS, 'the file', undefined);
  const theme = enumOf(doc, 'theme', THEME_IDS, 'the file', undefined);
  let lang;
  if (doc.lang !== undefined) {
    if (typeof doc.lang !== 'string' || !LANG.test(doc.lang)) err(`the file: "lang" is ${JSON.stringify(doc.lang)}; use a language tag such as "en", "pt-BR" or "ar"`);
    else lang = doc.lang;
  }
  let north = DEFAULTS.north;
  if (doc.north !== undefined) north = number(doc.north, 'the file: "north"', { min: -360, max: 360 }) ?? 0;

  let scale; // a denominator, or undefined for "choose the best fit"
  if (doc.scale !== undefined && doc.scale !== 'auto') {
    let v = doc.scale;
    if (typeof v === 'string' && /^1\s*:\s*\d+$/.test(v.trim())) v = Number(v.split(':')[1]);
    const list = scalesFor(units);
    if (typeof v !== 'number' || !list.includes(v)) {
      err(`the file: "scale" is ${JSON.stringify(doc.scale)}; use "auto" or one of ${list.map((s) => `1:${s}`).join(', ')}${units === 'ft' ? ' (these are the usual feet-and-inches scales)' : ''}`);
    } else scale = v;
  }

  let wallOuter = DEFAULTS.wallOuter;
  let wallInner = DEFAULTS.wallInner;
  if (doc.walls !== undefined) {
    if (!isObj(doc.walls)) err('the file: "walls" must hold outer and inner, such as { outer: 0.25, inner: 0.1 }');
    else {
      unknown(doc.walls, ['outer', 'inner'], 'walls');
      for (const key of ['outer', 'inner']) {
        if (doc.walls[key] === undefined) continue;
        const v = number(doc.walls[key], `walls.${key}`, { positive: true });
        if (v === undefined) continue;
        const m = toMetres(v, units);
        if (m > 1) err(`walls.${key} is ${inUnits(m, units)}; a wall thicker than 1 m is not a plan, it is a fort`);
        else if (key === 'outer') wallOuter = m;
        else wallInner = m;
      }
      if (wallInner > wallOuter) warn('walls.inner is thicker than walls.outer; the inside walls will look heavier than the outside');
    }
  }

  // Plans.
  let planDocs = [];
  if (doc.plans !== undefined && doc.rooms !== undefined) err('the file: use either "rooms" (one plan) or "plans" (several floors), not both');
  else if (doc.plans !== undefined) {
    if (!Array.isArray(doc.plans) || !doc.plans.length) err('the file: "plans" must be a list with at least one plan');
    else if (doc.plans.length > MAX.plans) err(`the file: ${doc.plans.length} plans; the limit is ${MAX.plans}`);
    else {
      doc.plans.forEach((p, i) => {
        if (!isObj(p)) return err(`plan ${i + 1} must hold a name and rooms`);
        unknown(p, PLAN_FIELDS, `plan ${i + 1}`);
        const name = text(p, 'name', LIMITS.planName, `plan ${i + 1}`, { required: doc.plans.length > 1 });
        planDocs.push({ name: name ?? '', rooms: p.rooms, where: `plan ${i + 1}${name ? ` "${slug(name)}"` : ''}` });
      });
    }
  } else if (doc.rooms !== undefined) planDocs = [{ name: '', rooms: doc.rooms, where: 'the plan' }];
  else err('the file: add "rooms" (a list of rooms) or "plans" (a list of floors)');

  const plans = [];
  for (const pd of planDocs) {
    if (!Array.isArray(pd.rooms) || !pd.rooms.length) {
      err(`${pd.where}: "rooms" must be a list with at least one room`);
      continue;
    }
    if (pd.rooms.length > MAX.rooms) {
      err(`${pd.where}: ${pd.rooms.length} rooms; the limit is ${MAX.rooms}`);
      continue;
    }
    plans.push(buildPlan(pd));
  }

  function buildPlan(pd) {
    const rooms = [];
    const names = new Set();
    pd.rooms.forEach((rd, ri) => {
      const room = buildRoom(rd, ri, pd);
      if (!room) return;
      if (names.has(room.name.toLowerCase())) warn(`${pd.where}: two rooms are called "${room.name}"; give each room its own name`);
      names.add(room.name.toLowerCase());
      rooms.push(room);
    });

    // Rooms must not share floor space.
    for (let a = 0; a < rooms.length; a++) {
      for (let b = a + 1; b < rooms.length; b++) {
        if (!G.polygonsOverlap(rooms[a].pts, rooms[b].pts)) continue;
        const area = G.overlapArea(rooms[a].pts, rooms[b].pts);
        const where = pd.where === 'the plan' ? '' : `${pd.where}: `;
        err(`${where}"${rooms[a].name}" overlaps "${rooms[b].name}"${area > 0.005 ? ` by about ${(units === 'ft' ? area / 0.09290304 : area).toFixed(1)} ${units === 'ft' ? 'ft²' : 'm²'}` : ''}; rooms may touch along a wall but must not share floor (move one, or shorten its width or depth)`);
      }
    }

    const plan = { name: pd.name, rooms, openings: [], where: pd.where };
    rooms.forEach((r, i) => (r.index = i));
    sharedWalls(rooms);
    rooms.forEach((r) => finishRoom(r));
    rooms.forEach((r) => resolveOpenings(r, plan));
    plan.pieces = wallPieces(plan);
    plan.bounds = planBounds(plan);
    return plan;
  }

  function buildRoom(rd, ri, pd) {
    const at = `${pd.where === 'the plan' ? '' : `${pd.where}, `}room ${ri + 1}`;
    if (!isObj(rd)) {
      err(`${at} must hold a name and a rect or points`);
      return null;
    }
    const name = text(rd, 'name', LIMITS.roomName, at, { required: true });
    const where = name ? `${pd.where === 'the plan' ? '' : `${pd.where}, `}room "${slug(name)}"` : at;
    unknown(rd, ROOM_FIELDS, where);
    const kind = enumOf(rd, 'kind', KINDS, where, undefined);
    for (const key of ['walls', 'show_area']) if (rd[key] !== undefined && typeof rd[key] !== 'boolean') err(`${where}: "${key}" must be true or false`);
    if (rd.rect !== undefined && rd.points !== undefined) {
      err(`${where}: use "rect" or "points", not both`);
      return null;
    }
    let user; // the corners in the order the file gives them
    let isRect = false;
    let rectBox;
    if (rd.rect !== undefined) {
      const r = rd.rect;
      if (!Array.isArray(r) || r.length !== 4) {
        err(`${where}: "rect" must be four numbers: [x, y, width, depth]`);
        return null;
      }
      const nums = r.map((v, i) => number(v, `${where}: rect[${i}]`, i > 1 ? { positive: true } : {}));
      if (nums.some((v) => v === undefined)) return null;
      const [x, y, w, h] = nums.map((v) => toMetres(v, units));
      user = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
      isRect = true;
      rectBox = { x, y, w, h };
    } else if (rd.points !== undefined) {
      const raw = rd.points;
      if (!Array.isArray(raw) || raw.length < 3) {
        err(`${where}: "points" needs at least 3 corners, each as [x, y]; the outline must close`);
        return null;
      }
      if (raw.length > 80) {
        err(`${where}: ${raw.length} points; the limit is 80`);
        return null;
      }
      const pts = raw.map((p, i) => pair(p, `${where}: points[${i}]`));
      if (pts.some((p) => !p)) return null;
      user = pts.map(([x, y]) => [toMetres(x, units), toMetres(y, units)]);
      const gap = G.len(G.sub(user[0], user[user.length - 1]));
      if (gap < 1e-9) user.pop();
      else if (gap < 0.05) {
        err(`${where}: the outline does not close. The last point is ${inUnits(gap, units)} from the first; make them equal, or drop the last point`);
        return null;
      }
      if (user.length < 3) {
        err(`${where}: "points" needs at least 3 different corners; the outline does not close`);
        return null;
      }
      for (let i = 0; i < user.length; i++) {
        if (G.len(G.sub(user[i], user[(i + 1) % user.length])) < 1e-6) {
          err(`${where}: points ${i + 1} and ${((i + 1) % user.length) + 1} are the same point; remove one`);
          return null;
        }
      }
      if (G.selfIntersects(user)) {
        err(`${where}: the outline crosses itself; list the corners in order around the room`);
        return null;
      }
      if (Math.abs(G.signedArea(user)) < 1e-6) {
        err(`${where}: the outline has no area; the points lie on one line`);
        return null;
      }
    } else {
      err(`${where}: give the room a "rect" ([x, y, width, depth]) or "points" (a list of corners)`);
      return null;
    }
    const reversed = !isRect && G.signedArea(user) < 0;
    const pts = reversed ? [...user].reverse() : user;
    const n = pts.length;
    const edges = pts.map((p, i) => {
      const q = pts[(i + 1) % n];
      const d = G.unit(G.sub(q, p));
      return { p, q, L: G.len(G.sub(q, p)), d, nIn: G.leftOf(d) };
    });
    const natRev = isRect ? [false, false, true, true] : edges.map(() => reversed);
    const room = {
      name: slug(name ?? ''),
      kind: kind || guessKind(name ?? ''),
      pts,
      edges,
      natRev,
      reversed,
      isRect,
      rect: rectBox,
      bounds: G.bounds(pts),
      wallsOn: rd.walls !== false,
      showArea: rd.show_area !== false,
      where,
      raw: rd,
      openings: [],
      furniture: [],
    };
    if (rd.label_at !== undefined) {
      const p = pair(rd.label_at, `${where}: "label_at"`);
      if (p) room.labelAt = [toMetres(p[0], units), toMetres(p[1], units)];
    }
    return room;
  }

  /** Find where rooms share wall, and so which edges are inside walls. */
  function sharedWalls(rooms) {
    for (const r of rooms) {
      r.edges.forEach((e, i) => {
        const any = [];
        const lower = [];
        for (const s of rooms) {
          if (s === r || !s.wallsOn) continue;
          for (const f of s.edges) {
            const off = (pt) => Math.abs(G.cross(G.sub(pt, e.p), e.d));
            if (off(f.p) > 1e-3 || off(f.q) > 1e-3) continue;
            const t0 = G.dot(G.sub(f.p, e.p), e.d);
            const t1 = G.dot(G.sub(f.q, e.p), e.d);
            const a = Math.max(0, Math.min(t0, t1));
            const b = Math.min(e.L, Math.max(t0, t1));
            if (b - a < 1e-3) continue;
            any.push([a, b]);
            if (s.index < r.index) lower.push([a, b]);
          }
        }
        e.shared = G.unionIntervals(any);
        e.coveredByLower = G.unionIntervals(lower);
        const sharedLen = e.shared.reduce((s, [a, b]) => s + b - a, 0);
        e.inside = sharedLen >= e.L * 0.5;
      });
    }
  }

  /** Net floor area, label position, and the furniture. */
  function finishRoom(room) {
    const half = room.edges.map((e) => (room.wallsOn ? (e.inside ? wallInner : wallOuter) / 2 : 0));
    const gross = Math.abs(G.signedArea(room.pts));
    let inner = room.pts;
    if (room.wallsOn) {
      inner = G.inset(room.pts, half);
      if (G.signedArea(inner) <= 0 || G.selfIntersects(inner)) {
        err(`${room.where}: the room is too small for its walls`);
        inner = room.pts;
      }
    }
    room.gross = gross;
    room.inner = inner;
    room.area = Math.abs(G.signedArea(inner));
    room.labelPos = room.labelAt || G.labelPoint(inner);
    if (room.labelAt && !G.insideOrOn(room.labelAt, room.pts)) warn(`${room.where}: "label_at" is outside the room`);
    // Inside size for rectangles: width and depth between the wall faces.
    if (room.isRect) room.inside = { w: room.rect.w - half[0] - half[2], h: room.rect.h - half[1] - half[3] };

    const specs = room.raw.furniture;
    if (specs === undefined) return;
    if (!Array.isArray(specs)) return err(`${room.where}: "furniture" must be a list`);
    if (specs.length > MAX.furniture) return err(`${room.where}: ${specs.length} furniture items; the limit is ${MAX.furniture}`);
    specs.forEach((f, i) => {
      const at = `${room.where}, furniture ${i + 1}`;
      if (!isObj(f)) return err(`${at} must hold a type and an at position`);
      unknown(f, FURNITURE_FIELDS, at);
      if (typeof f.type !== 'string' || !FURNITURE_TYPES.includes(f.type)) {
        return err(`${at}: "type" is ${JSON.stringify(f.type)}; use one of: ${FURNITURE_TYPES.join(', ')}`);
      }
      const label = text(f, 'label', LIMITS.label, at);
      const [dw, dh] = FURNITURE[f.type];
      let size = [dw, dh];
      if (f.size !== undefined) {
        const s = pair(f.size, `${at}: "size"`, { positive: true });
        if (!s) return;
        size = [toMetres(s[0], units), toMetres(s[1], units)];
      }
      const pos = f.at === undefined ? undefined : pair(f.at, `${at}: "at"`);
      if (f.at === undefined) return err(`${at}: "at" is required: the [x, y] of the item's top-left corner, measured from the room's top-left corner`);
      if (!pos) return;
      const rot = f.rotate === undefined ? 0 : number(f.rotate, `${at}: "rotate"`, { min: -360, max: 360 });
      if (rot === undefined) return;
      let chairs = 0;
      if (f.chairs !== undefined) {
        if (!CHAIR_TYPES.includes(f.type)) err(`${at}: "chairs" works on ${CHAIR_TYPES.join(', ')}`);
        else if (!Number.isInteger(f.chairs) || f.chairs < 0 || f.chairs > 24) err(`${at}: "chairs" must be a whole number from 0 to 24`);
        else chairs = f.chairs;
      }
      let direction;
      if (f.direction !== undefined) {
        if (f.type !== 'stairs') err(`${at}: "direction" works on stairs`);
        else if (f.direction !== 'up' && f.direction !== 'down') err(`${at}: "direction" is ${JSON.stringify(f.direction)}; use up or down`);
        else direction = f.direction;
      }
      let cols = 1, rows = 1;
      if (f.repeat !== undefined) {
        if (!Array.isArray(f.repeat) || f.repeat.length !== 2 || !f.repeat.every((v) => Number.isInteger(v) && v >= 1 && v <= 60)) {
          return err(`${at}: "repeat" must be [columns, rows], two whole numbers from 1 to 60`);
        }
        [cols, rows] = f.repeat;
      }
      let gap = [0.1, 0.1];
      if (f.gap !== undefined) {
        const g = typeof f.gap === 'number' ? [f.gap, f.gap] : pair(f.gap, `${at}: "gap"`, { min: 0 });
        if (!g || g.some((v) => typeof v !== 'number' || v < 0)) return err(`${at}: "gap" must be a number, or [across, down], that is 0 or more`);
        gap = g.map((v) => toMetres(v, units));
      }
      if (cols * rows > 400) return err(`${at}: "repeat" makes ${cols * rows} copies; the limit is 400`);
      room.instances = (room.instances || 0) + cols * rows;
      const ox = toMetres(pos[0], units);
      const oy = toMetres(pos[1], units);
      // "at" is the top-left corner of the item as it lies on the plan. A quarter turn swaps width and depth.
      const quarter = Math.abs(rot % 180) === 90;
      const fw = quarter ? size[1] : size[0];
      const fh = quarter ? size[0] : size[1];
      let outside = false;
      for (let cx = 0; cx < cols; cx++) {
        for (let cy = 0; cy < rows; cy++) {
          const item = {
            type: f.type,
            x: room.bounds.minX + ox + cx * (fw + gap[0]) + fw / 2 - size[0] / 2,
            y: room.bounds.minY + oy + cy * (fh + gap[1]) + fh / 2 - size[1] / 2,
            w: size[0],
            h: size[1],
            rot,
            label,
            chairs,
            direction,
          };
          room.furniture.push(item);
          if (f.type !== 'rug' && !boxInside(item, room.pts)) outside = true;
        }
      }
      if (outside) warn(`${at} (${f.type}) reaches outside ${room.name}; move it with "at", or shrink it with "size"`);
    });
  }

  function boxInside(item, pts) {
    const c = [item.x + item.w / 2, item.y + item.h / 2];
    const a = (item.rot * Math.PI) / 180;
    const cs = Math.cos(a), sn = Math.sin(a);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([sx, sy]) => {
      const dx = (sx * item.w) / 2, dy = (sy * item.h) / 2;
      const p = [c[0] + dx * cs - dy * sn, c[1] + dx * sn + dy * cs];
      return G.insideOrOn(p, pts) || G.distToOutline(p, pts) < 0.06;
    });
  }

  /** Doors and windows: find the wall each one sits in, and check it fits. */
  function resolveOpenings(room, plan) {
    for (const kind of ['door', 'window']) {
      const key = kind === 'door' ? 'doors' : 'windows';
      const list = room.raw[key];
      if (list === undefined) continue;
      if (!Array.isArray(list)) {
        err(`${room.where}: "${key}" must be a list`);
        continue;
      }
      if (list.length > MAX.openings) {
        err(`${room.where}: ${list.length} ${key}; the limit is ${MAX.openings}`);
        continue;
      }
      list.forEach((od, i) => {
        const at = `${room.where}, ${kind} ${i + 1}`;
        if (!isObj(od)) return err(`${at} must hold a wall and an at position`);
        unknown(od, kind === 'door' ? DOOR_FIELDS : WINDOW_FIELDS, at);
        const type = kind === 'door' ? enumOf(od, 'type', DOOR_TYPES, at, 'single') : 'window';
        const swing = kind === 'door' ? enumOf(od, 'swing', ['in', 'out'], at, 'in') : 'in';
        const hinge = kind === 'door' ? enumOf(od, 'hinge', ['start', 'end'], at, 'start') : 'start';
        let width = DEFAULTS[kind];
        if (od.width !== undefined) {
          const w = number(od.width, `${at}: "width"`, { positive: true });
          if (w === undefined) return;
          width = toMetres(w, units);
        }
        if (width < 0.3) return err(`${at}: "width" is ${inUnits(width, units)}; make it at least 0.3 m (1 ft)`);

        let edgeIndex;
        let offset; // distance along the wall in its natural direction
        if (od.pos !== undefined) {
          if (od.wall !== undefined || od.at !== undefined) return err(`${at}: use "wall" with "at", or "pos", not both`);
          const p = pair(od.pos, `${at}: "pos"`);
          if (!p) return;
          const P = [toMetres(p[0], units), toMetres(p[1], units)];
          let best = { dist: Infinity };
          room.edges.forEach((e, ei) => {
            const r = G.distToSegment(P, e.p, e.q);
            if (r.dist < best.dist) best = { ...r, ei };
          });
          if (best.dist > 0.3) {
            return err(`${at} is not on a wall: ${JSON.stringify(od.pos)} is ${inUnits(best.dist, units)} from the nearest wall of ${room.name}. Move "pos" onto the wall, or use "wall" and "at"`);
          }
          edgeIndex = best.ei;
          const e = room.edges[edgeIndex];
          const along = room.natRev[edgeIndex] ? e.L - best.t : best.t;
          offset = along - width / 2;
        } else {
          const side = od.wall;
          if (side === undefined) return err(`${at}: "wall" is required (${room.isRect ? 'north, east, south or west' : `a corner number from 1 to ${room.pts.length}`}), or give "pos"`);
          if (room.isRect) {
            if (typeof side !== 'string' || !(side.toLowerCase() in SIDE_INDEX)) return err(`${at}: "wall" is ${JSON.stringify(side)}; use north, east, south or west`);
            edgeIndex = SIDE_INDEX[side.toLowerCase()];
          } else {
            const n = room.pts.length;
            if (!Number.isInteger(side) || side < 1 || side > n) return err(`${at}: "wall" is ${JSON.stringify(side)}; ${room.name} has ${n} walls, so use a number from 1 to ${n} (wall 1 runs from point 1 to point 2)`);
            const k = side - 1;
            edgeIndex = room.reversed ? (n - 2 - k + n) % n : k;
          }
          const L = room.edges[edgeIndex].L;
          if (od.at === 'center' || od.at === 'centre') offset = (L - width) / 2;
          else if (od.at === undefined) return err(`${at}: "at" is required: the distance along the wall to the near edge of the ${kind}, or "center"`);
          else {
            const v = number(od.at, `${at}: "at"`, { min: 0 });
            if (v === undefined) return;
            offset = toMetres(v, units);
          }
        }
        const e = room.edges[edgeIndex];
        const rev = room.natRev[edgeIndex];
        // Distances along the edge itself (its own direction).
        const s0 = rev ? e.L - (offset + width) : offset;
        const s1 = s0 + width;
        if (s0 < -0.02 || s1 > e.L + 0.02) {
          return err(`${at} does not fit its wall: it spans ${inUnits(offset, units)} to ${inUnits(offset + width, units)} but the wall is ${inUnits(e.L, units)} long. Shrink "width" or move "at"`);
        }
        const margin = (e.inside ? wallInner : wallOuter) / 2;
        if (s0 < margin - 0.01 || s1 > e.L - margin + 0.01) warn(`${at} runs into a corner; move it ${inUnits(margin, units)} or more away from the end of the wall`);
        const dir = rev ? G.mul(e.d, -1) : e.d;
        const start = rev ? e.q : e.p;
        const A = G.add(start, G.mul(dir, offset));
        const B = G.add(A, G.mul(dir, width));
        const o = {
          kind,
          type,
          swing,
          hingeAtA: hinge === 'start',
          room,
          edge: edgeIndex,
          A,
          B,
          width,
          dir,
          s0,
          s1,
          nIn: e.nIn,
          mid: G.mul(G.add(A, B), 0.5),
        };
        for (const other of room.openings) {
          if (other.edge === edgeIndex && Math.min(other.s1, s1) - Math.max(other.s0, s0) > 0.02) {
            return err(`${at} overlaps ${other.kind} on the same wall; move one of them`);
          }
        }
        if (!room.wallsOn) warn(`${at}: ${room.name} has "walls: false", so there is no wall to cut`);
        o.shared = e.shared.some(([a, b]) => a <= s0 + 0.02 && b >= s1 - 0.02);
        if (kind === 'window' && o.shared) warn(`${at} sits on a wall shared with another room; windows belong on outside walls`);
        room.openings.push(o);
        plan.openings.push(o);
      });
    }
  }

  /** Wall pieces: each piece of wall, with its thickness and mitred ends, minus the door and window gaps. */
  function wallPieces(plan) {
    const pieces = [];
    for (const r of plan.rooms) {
      if (!r.wallsOn) continue;
      const n = r.edges.length;
      r.edges.forEach((e, i) => {
        const outside = G.subtractIntervals([[0, e.L]], e.shared);
        const inside = G.subtractIntervals(e.shared, e.coveredByLower);
        const cuts = [];
        for (const o of plan.openings) {
          const off = (pt) => Math.abs(G.cross(G.sub(pt, e.p), e.d));
          if (off(o.A) > 0.03 || off(o.B) > 0.03) continue;
          const t0 = G.dot(G.sub(o.A, e.p), e.d);
          const t1 = G.dot(G.sub(o.B, e.p), e.d);
          cuts.push([Math.min(t0, t1), Math.max(t0, t1)]);
        }
        const turn = (d1, d2) => {
          const a = Math.atan2(G.cross(d1, d2), G.dot(d1, d2));
          return Math.max(-3, Math.min(3, Math.tan(a / 2)));
        };
        const prev = r.edges[(i + n - 1) % n];
        const next = r.edges[(i + 1) % n];
        for (const [list, t] of [[outside, wallOuter], [inside, wallInner]]) {
          for (const [a, b] of G.subtractIntervals(list, cuts)) {
            const h = t / 2;
            const tA = a < 1e-6 ? turn(prev.d, e.d) : 0;
            const tB = b > e.L - 1e-6 ? turn(e.d, next.d) : 0;
            const Pa = G.add(e.p, G.mul(e.d, a));
            const Pb = G.add(e.p, G.mul(e.d, b));
            const nl = e.nIn;
            const q = (P, sign, tn, dirSign) => G.add(G.add(P, G.mul(nl, sign * h)), G.mul(e.d, dirSign * h * tn));
            pieces.push({
              room: r,
              edge: i,
              t,
              poly: [q(Pa, 1, tA, 1), q(Pb, 1, tB, -1), q(Pb, -1, tB, 1), q(Pa, -1, tA, -1)],
            });
          }
        }
      });
    }
    return pieces;
  }

  function planBounds(plan) {
    const all = [];
    for (const r of plan.rooms) all.push(...r.pts);
    let b = G.bounds(all);
    const pad = wallOuter / 2 + 0.02;
    let minX = b.minX - pad, minY = b.minY - pad, maxX = b.maxX + pad, maxY = b.maxY + pad;
    for (const o of plan.openings) {
      if (o.kind !== 'door' || o.type === 'sliding' || o.type === 'opening') continue;
      const s = o.swing === 'in' ? 1 : -1;
      const w = o.type === 'double' ? o.width / 2 : o.width;
      for (const P of [o.A, o.B]) {
        const tip = G.add(P, G.mul(o.nIn, s * w));
        minX = Math.min(minX, tip[0]); maxX = Math.max(maxX, tip[0]); minY = Math.min(minY, tip[1]); maxY = Math.max(maxY, tip[1]);
      }
    }
    // Overall dimensions run between the outside faces of the walled rooms.
    const walled = plan.rooms.filter((r) => r.wallsOn);
    const wb = G.bounds((walled.length ? walled : plan.rooms).flatMap((r) => r.pts));
    return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY, wallsW: wb.w + wallOuter, wallsH: wb.h + wallOuter, faceMinX: wb.minX - wallOuter / 2, faceMinY: wb.minY - wallOuter / 2 };
  }

  for (const plan of plans) {
    const total = plan.rooms.reduce((s, r) => s + (r.instances || 0), 0);
    if (total > MAX.instances) err(`${plan.where}: ${total} furniture items; the limit is ${MAX.instances}`);
    plan.netArea = plan.rooms.filter((r) => r.kind !== 'outdoor').reduce((s, r) => s + r.area, 0);
  }

  const model = {
    title: title ?? '',
    subtitle,
    drawnBy,
    date,
    revision,
    units,
    scale,
    paper,
    orientation,
    theme,
    lang,
    north,
    wallOuter,
    wallInner,
    plans,
  };
  return { errors, warnings, model };
}

export { ALL_SCALES };
