// Render a floor plan document to one self-contained HTML file.
// Each plan is one sheet: an inline SVG whose units are millimetres on the paper, so the
// drawing prints at true scale. The engine fits the plan to the paper, picks a standard scale
// and states it. A small inline script shrinks any label that its font would overflow.

import { esc, langDir, textWidth, wrapText } from './text.mjs';
import { PAPERS, PAPER_IDS } from './papers.mjs';
import { THEMES, THEME_IDS, DEFAULT_THEME } from '../themes/index.mjs';
import { compile, KINDS } from './model.mjs';
import { chooseSheet, sheetGeometry } from './layout.mjs';
import { drawFurniture } from './furniture.mjs';
import { fmtLength, fmtShort, fmtArea, scaleLabel, M_PER_FT } from './units.mjs';
import * as G from './geom.mjs';

export const DISCLAIMER = 'Illustration only. Not a survey. Do not use it to build, buy, let or insure a property.';

const BASE_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact;-webkit-text-size-adjust:100%}
body{background:#dcdcd7;display:flex;flex-direction:column;align-items:center;gap:36px;padding:36px 16px}
.sheet{position:relative;flex:none;width:min(var(--w),100%);aspect-ratio:var(--ar);overflow:hidden;box-shadow:0 1px 2px rgba(0,0,0,.1),0 18px 44px rgba(0,0,0,.18)}
.sheet svg{display:block;width:100%;height:100%;direction:ltr}
.sheet text{font-kerning:normal;white-space:pre}
.sheet .wall-h{fill:none}
.defs{position:absolute;width:0;height:0;overflow:hidden}
.preview-row{display:flex;flex-wrap:wrap;gap:36px;justify-content:center;align-items:flex-start}
.preview{display:flex;flex-direction:column;align-items:center;gap:12px}
.preview .sheet{width:min(var(--pw,460px),100%)}
.preview figcaption{font:500 14px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;color:#26282c}
.preview figcaption span{color:#5f6368;font-weight:400}
@media print{
  body{background:none;padding:0;display:block}
  .sheet{width:var(--w);height:var(--h);aspect-ratio:auto;box-shadow:none;break-after:page;page-break-after:always}
  .sheet:last-of-type{break-after:auto;page-break-after:auto}
  .defs{display:block}
}`;

// Shrink any label whose real font is wider than the room allows (data-max, in mm),
// then flag the page when a label still reaches outside the sheet. Runs again after
// web fonts load and before printing.
const FIT_SCRIPT = `(function(){function fit(){var bad=0;document.querySelectorAll('.sheet svg').forEach(function(s){var vb=s.viewBox.baseVal;s.querySelectorAll('text[data-max]').forEach(function(t){var max=parseFloat(t.getAttribute('data-max')),fs=parseFloat(t.getAttribute('data-fs')),min=fs*0.55,cur=fs;t.setAttribute('font-size',fs);var n=0;while(t.getBBox().width>max&&cur>min&&n++<40){cur*=0.95;t.setAttribute('font-size',cur.toFixed(3));}});s.querySelectorAll('text').forEach(function(t){if(t.getAttribute('transform'))return;var b=t.getBBox();if(b.x<-0.5||b.y<-0.5||b.x+b.width>vb.width+0.5||b.y+b.height>vb.height+0.5)bad++;});});document.documentElement.setAttribute('data-fit',bad?'overflow':'ok');}
fit();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);addEventListener('load',fit);addEventListener('beforeprint',fit);})();`;

const n2 = (v) => String(Math.round(v * 100) / 100);
const pathOf = (pts) => `M${pts.map(([x, y]) => `${n2(x)} ${n2(y)}`).join('L')}Z`;

function pickTheme(id) {
  const theme = THEMES[id];
  if (!theme) throw new Error(`unknown theme "${id}"; use one of: ${THEME_IDS.join(', ')}`);
  return theme;
}

function fontLink(themes) {
  const families = [...new Set(themes.flatMap((t) => t.fonts || []))];
  if (!families.length) return '';
  return `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${families.map((f) => `family=${f}`).join('&amp;')}&amp;display=swap">`;
}

/** The size that makes `text` fit `maxW` mm, from `size` down to `min`. */
function fitSize(text, maxW, size, min, charW, tracking = 0) {
  let s = size;
  const w = (v) => textWidth(text, v, charW) + String(text).length * tracking * v;
  while (w(s) > maxW && s > min) s *= 0.96;
  return Math.max(s, min);
}

/** Cut text with an ellipsis so it fits. */
function clip(text, maxW, size, charW) {
  const chars = [...String(text)];
  if (textWidth(text, size, charW) <= maxW) return String(text);
  while (chars.length > 1 && textWidth(chars.join('') + '…', size, charW) > maxW) chars.pop();
  return chars.join('') + '…';
}

const T = (cls, x, y, size, content, extra = '') => `<text class="${cls}" x="${n2(x)}" y="${n2(y)}" font-size="${n2(size)}"${extra}>${esc(content)}</text>`;

const WALL_CLEARANCE = 0.8;

/** Lay out the lines of one room label to fit the room. Returns text elements as a string. */
function roomLabel(room, ctx, obstacles) {
  const { k, f, theme, units } = ctx;
  const m = theme.metrics;
  const chord = G.chordAt(room.inner, room.labelPos[0], room.labelPos[1]);
  const availW = Math.max(4, (chord.right - chord.left) * k - 2.4 * f);
  const ib = G.bounds(room.inner);
  const availH = Math.max(3, ib.h * k * (room.isRect ? 0.92 : 0.8) - 1.2 * f);
  const name = room.name;
  const area = room.showArea ? fmtArea(room.area, units) : null;
  const dims = room.showArea && room.isRect && room.inside ? `${fmtShort(room.inside.w, units)} × ${fmtShort(room.inside.h, units)}${units === 'ft' ? '' : ' m'}` : null;
  const base = m.nameSize * f;
  const nameText = (s) => (m.caps ? s.toUpperCase() : s);
  const as = m.areaScale;
  const attempts = [
    { area, dims, min: 0.8 },
    { area, dims: null, min: 0.7 },
    { area: null, dims: null, min: 0.55 },
  ];
  // Every layout that fits the room, from the biggest down. The first one with a clear spot wins.
  const fitting = [];
  for (const at of attempts) {
    let kept = 0;
    for (let scale = 1; scale >= at.min - 1e-9 && kept < 3; scale -= 0.05) {
      const size = base * scale;
      for (const lines of [1, 2]) {
        if (lines === 2 && (scale > 0.85 || name.split(/\s+/).length < 2)) continue;
        const parts = wrapText(name, lines);
        const nameW = Math.max(...parts.map((p) => textWidth(nameText(p), size, m.charW) + p.length * m.tracking * size));
        const areaW = at.area ? textWidth(at.area, size * as, m.numW) : 0;
        const dimW = at.dims ? textWidth(at.dims, size * 0.76, m.numW) : 0;
        const h = parts.length * size * 1.18 + (at.area ? size * as * 1.3 : 0) + (at.dims ? size * 1.0 : 0);
        const w = Math.max(nameW, areaW, dimW);
        if (w <= availW && h <= availH && kept < 3) {
          fitting.push({ parts, at, size, w, h });
          kept++;
        }
      }
    }
  }
  if (!fitting.length) fitting.push({ parts: [name], at: { area: null, dims: null }, size: base * 0.55, w: availW, h: base * 0.65 });
  let best = null;
  for (const cand of fitting) {
    const spot = room.labelAt ? { x: room.labelPos[0], y: room.labelPos[1], hit: 0 } : findSpot(room, cand, k, f, obstacles);
    if (!best || spot.hit < best.spot.hit - 1e-9) best = { cand, spot };
    if (spot.hit === 0) break;
  }
  const { cand, spot } = best;
  const here = G.chordAt(room.inner, spot.x, spot.y);
  const toNearestWall = Math.min(spot.x - here.left, here.right - spot.x);
  const maxW = Math.max(cand.w * 0.9, 2 * (toNearestWall * k - WALL_CLEARANCE * f));
  return emitLabel(cand, ctx.px(spot.x), ctx.py(spot.y), maxW, as, nameText);
}

/** Find where a label block sits best: inside the room, clear of furniture and door swings, near the middle. */
function findSpot(room, cand, k, f, obstacles) {
  const hw = (cand.w * 1.04) / k / 2 + (WALL_CLEARANCE * f) / k;
  const hh = (cand.h * 1.04) / k / 2 + (WALL_CLEARANCE * f) / k / 2;
  const b = G.bounds(room.inner);
  const c = room.labelPos;
  const near = obstacles.filter((o) => o.x1 > b.minX && o.x0 < b.maxX && o.y1 > b.minY && o.y0 < b.maxY);
  let best = { x: c[0], y: c[1], hit: Infinity, cost: Infinity };
  const step = Math.max(0.1, Math.min(b.w, b.h) / 24);
  for (let x = b.minX + hw; x <= b.maxX - hw + 1e-9; x += step) {
    for (let y = b.minY + hh; y <= b.maxY - hh + 1e-9; y += step) {
      const corners = [[x - hw, y - hh], [x + hw, y - hh], [x + hw, y + hh], [x - hw, y + hh]];
      if (!corners.every((p) => G.insideOrOn(p, room.inner))) continue;
      let hit = 0;
      for (const o of near) {
        const ox = Math.min(x + hw, o.x1) - Math.max(x - hw, o.x0);
        const oy = Math.min(y + hh, o.y1) - Math.max(y - hh, o.y0);
        if (ox > 0 && oy > 0) hit += ox * oy;
      }
      const cost = Math.hypot(x - c[0], y - c[1]);
      if (hit < best.hit - 1e-9 || (Math.abs(hit - best.hit) <= 1e-9 && cost < best.cost)) best = { x, y, hit, cost };
    }
  }
  if (best.hit === Infinity) best = { x: c[0], y: c[1], hit: 0, cost: 0 };
  return best;
}

/** The floor space that furniture and door swings take, as boxes in metres. */
function obstaclesOf(plan) {
  const out = [];
  for (const r of plan.rooms) {
    for (const it of r.furniture) {
      if (it.type === 'rug') continue;
      const a = (it.rot * Math.PI) / 180;
      const ex = (Math.abs(Math.cos(a)) * it.w + Math.abs(Math.sin(a)) * it.h) / 2 + (it.chairs ? 0.42 : 0);
      const ey = (Math.abs(Math.sin(a)) * it.w + Math.abs(Math.cos(a)) * it.h) / 2 + (it.chairs ? 0.42 : 0);
      const cx = it.x + it.w / 2, cy = it.y + it.h / 2;
      out.push({ x0: cx - ex, x1: cx + ex, y0: cy - ey, y1: cy + ey });
    }
  }
  for (const o of plan.openings) {
    if (o.kind !== 'door' || o.type === 'sliding' || o.type === 'opening') continue;
    const sd = G.mul(o.nIn, o.swing === 'in' ? 1 : -1);
    const w = o.type === 'double' ? o.width / 2 : o.width;
    const pts = [o.A, o.B, G.add(o.A, G.mul(sd, w)), G.add(o.B, G.mul(sd, w))];
    const bb = G.bounds(pts);
    out.push({ x0: bb.minX, x1: bb.maxX, y0: bb.minY, y1: bb.maxY });
  }
  return out;
}

function emitLabel(cand, cx, cy, maxW, areaScale, nameText) {
  const { parts, at, size } = cand;
  const lines = [];
  for (const p of parts) lines.push({ cls: 'name', text: nameText(p), size, lh: size * 1.18 });
  if (at.area) lines.push({ cls: 'area', text: at.area, size: size * areaScale, lh: size * areaScale * 1.3 });
  if (at.dims) lines.push({ cls: 'dims', text: at.dims, size: size * 0.76, lh: size * 1.0 });
  const total = lines.reduce((s, l) => s + l.lh, 0);
  let y = cy - total / 2;
  return lines
    .map((l) => {
      y += l.lh;
      const baseline = y - l.lh * 0.24;
      return `<text class="${l.cls}" x="${n2(cx)}" y="${n2(baseline)}" font-size="${n2(l.size)}" text-anchor="middle" data-fs="${n2(l.size)}" data-max="${n2(maxW)}">${esc(l.text)}</text>`;
    })
    .join('');
}

/** A dimension line from p1 to p2 (mm), offset to one side, with a text label. */
function dimension(p1, p2, offset, label, f, vertical, size) {
  const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
  const L = Math.hypot(dx, dy);
  const d = [dx / L, dy / L];
  const nrm = vertical ? [-1, 0] : [0, -1];
  const a = [p1[0] + nrm[0] * offset, p1[1] + nrm[1] * offset];
  const b = [p2[0] + nrm[0] * offset, p2[1] + nrm[1] * offset];
  const tick = 1.3 * f;
  const ext = 1.4 * f;
  const gap = 1.2 * f;
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const ticks = [a, b]
    .map(([x, y]) => `M${n2(x - (d[0] + nrm[0]) * tick)} ${n2(y - (d[1] + nrm[1]) * tick)}L${n2(x + (d[0] + nrm[0]) * tick)} ${n2(y + (d[1] + nrm[1]) * tick)}`)
    .join('');
  const extLines = [[p1, a], [p2, b]]
    .map(([p, q]) => `M${n2(p[0] + nrm[0] * gap)} ${n2(p[1] + nrm[1] * gap)}L${n2(q[0] + nrm[0] * ext)} ${n2(q[1] + nrm[1] * ext)}`)
    .join('');
  const text = vertical
    ? `<text class="dim-text" x="${n2(mid[0] - 1.1 * f)}" y="${n2(mid[1])}" font-size="${n2(size)}" text-anchor="middle" transform="rotate(-90 ${n2(mid[0] - 1.1 * f)} ${n2(mid[1])})">${esc(label)}</text>`
    : `<text class="dim-text" x="${n2(mid[0])}" y="${n2(mid[1] - 1.1 * f)}" font-size="${n2(size)}" text-anchor="middle">${esc(label)}</text>`;
  return `<g class="dim-g"><path class="dim" d="M${n2(a[0])} ${n2(a[1])}L${n2(b[0])} ${n2(b[1])}${ticks}${extLines}"/>${text}</g>`;
}

/** Nice scale bar length in metres that fits `maxMm` at `k` mm per metre. */
function scaleBar(units, k, maxMm) {
  const metric = [1, 2, 3, 4, 5, 10, 20, 50, 100];
  const feet = [5, 10, 15, 20, 25, 30, 40, 50, 100];
  const list = units === 'ft' ? feet : metric;
  let total = list[0];
  for (const v of list) if (v * (units === 'ft' ? M_PER_FT : 1) * k <= maxMm) total = v;
  const segs = total <= 5 ? (total === 1 ? 2 : total) : total % 5 === 0 ? 5 : total % 4 === 0 ? 4 : 2;
  const step = total / segs;
  return { total, segs, step, mm: total * (units === 'ft' ? M_PER_FT : 1) * k };
}

function northArrow(cx, cy, r, deg, f) {
  const tip = [cx, cy - r * 1.02];
  const l = [cx - r * 0.5, cy + r * 0.62];
  const rr = [cx + r * 0.5, cy + r * 0.62];
  const notch = [cx, cy + r * 0.28];
  const a = (deg * Math.PI) / 180;
  const nx = cx + Math.sin(a) * (r + 2.9 * f);
  const ny = cy - Math.cos(a) * (r + 2.9 * f) + 0.9 * f;
  return (
    `<circle class="north-ring" cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(r)}"/>` +
    `<g transform="rotate(${n2(deg)} ${n2(cx)} ${n2(cy)})"><path class="north-a" d="M${n2(tip[0])} ${n2(tip[1])}L${n2(notch[0])} ${n2(notch[1])}L${n2(l[0])} ${n2(l[1])}Z"/>` +
    `<path class="north-b" d="M${n2(tip[0])} ${n2(tip[1])}L${n2(rr[0])} ${n2(rr[1])}L${n2(notch[0])} ${n2(notch[1])}Z"/></g>` +
    `<text class="north-n" x="${n2(nx)}" y="${n2(ny)}" font-size="${n2(3.2 * f)}" text-anchor="middle">N</text>`
  );
}

/** One plan as one sheet. */
function sheetSvg(model, plan, pi, sheet, baseTheme) {
  const theme = { ...baseTheme, metrics: { areaScale: 0.86, dimSize: 2.5, ...baseTheme.metrics } };
  const { W, H, den } = sheet;
  const g = sheetGeometry(W, H);
  const { f, frame, tb, region } = g;
  const k = 1000 / den;
  const b = plan.bounds;
  const ox = region.x + (region.w - b.w * k) / 2 - b.minX * k;
  const oy = region.y + (region.h - b.h * k) / 2 - b.minY * k;
  const px = (x) => ox + x * k;
  const py = (y) => oy + y * k;
  const P = ([x, y]) => [px(x), py(y)];
  const units = model.units;
  const ctx = { k, f, px, py, theme, units };
  const out = [];
  const title = `${model.title}${plan.name ? `, ${plan.name}` : ''}`;
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n2(W)} ${n2(H)}" role="img" aria-label="${esc(`Floor plan: ${title}. Scale ${scaleLabel(den, units)}.`)}">`);
  out.push(`<title>${esc(`Floor plan: ${title}`)}</title>`);
  out.push(`<rect class="paper" width="${n2(W)}" height="${n2(H)}"/>`);
  if (theme.decor) out.push(theme.decor({ W, H, f, frame, tb, region, id: theme.id }));
  out.push(`<rect class="frame" x="${n2(frame.x)}" y="${n2(frame.y)}" width="${n2(frame.w)}" height="${n2(frame.h)}"/>`);

  // Rooms.
  out.push('<g class="rooms">');
  for (const r of plan.rooms) out.push(`<path class="room k-${KINDS.includes(r.kind) ? r.kind : 'other'}" d="${pathOf(r.pts.map(P))}"/>`);
  out.push('</g>');

  // Furniture, rugs first.
  const items = plan.rooms.flatMap((r) => r.furniture);
  items.sort((a, c) => (a.type === 'rug' ? 0 : 1) - (c.type === 'rug' ? 0 : 1));
  out.push('<g class="rough"><g class="furn">');
  for (const it of items) {
    const { svg, center } = drawFurniture(it, k, [ox, oy]);
    out.push(svg);
    if (it.label) {
      const a = (it.rot * Math.PI) / 180;
      const across = (Math.abs(Math.cos(a)) * it.w + Math.abs(Math.sin(a)) * it.h) * k;
      const size = fitSize(it.label, Math.max(3, across * 0.9), 2.4 * f, 1.4 * f, theme.metrics.charW);
      out.push(`<text class="flabel" x="${n2(center[0])}" y="${n2(center[1] + size * 0.33)}" font-size="${n2(size)}" text-anchor="middle" data-fs="${n2(size)}" data-max="${n2(Math.max(3, across * 0.92))}">${esc(it.label)}</text>`);
    }
  }
  out.push('</g>');

  // Walls: an outline layer, a solid layer that hides inner outlines, and an optional hatch layer.
  const wallPath = plan.pieces.map((p) => pathOf(p.poly.map(P))).join('');
  out.push(`<path class="wall-o" d="${wallPath}"/><path class="wall" d="${wallPath}"/><path class="wall-h" d="${wallPath}"/>`);

  // Windows and doors.
  out.push('<g class="openings">');
  for (const o of plan.openings) {
    const e = o.room.edges[o.edge];
    const t = e.inside ? model.wallInner : model.wallOuter;
    const h = t / 2;
    const nl = o.nIn;
    const q = (A, s) => G.add(A, G.mul(nl, s));
    if (o.kind === 'window') {
      out.push(`<path class="win" d="${pathOf([q(o.A, h), q(o.B, h), q(o.B, -h), q(o.A, -h)].map(P))}"/>`);
      for (const s of [0.2 * t, -0.2 * t]) out.push(`<path class="win-glass" d="M${P(q(o.A, s)).map(n2).join(' ')}L${P(q(o.B, s)).map(n2).join(' ')}"/>`);
      continue;
    }
    if (!o.room.wallsOn || o.type === 'opening') continue;
    const sd = G.mul(nl, o.swing === 'in' ? 1 : -1);
    const leaf = (Hn, J, w) => {
      const tipm = G.add(Hn, G.mul(sd, w));
      const lt = 0.045;
      const dd = G.mul(o.dir, lt / 2);
      const quad = [G.sub(Hn, dd), G.add(Hn, dd), G.add(tipm, dd), G.sub(tipm, dd)];
      const u = G.sub(J, Hn);
      const v = G.sub(tipm, Hn);
      const sweep = G.cross(u, v) > 0 ? 1 : 0;
      const R = n2(w * k);
      const [jx, jy] = P(J);
      const [tx, ty] = P(tipm);
      return `<path class="door-leaf" d="${pathOf(quad.map(P))}"/><path class="door-arc" d="M${n2(jx)} ${n2(jy)}A${R} ${R} 0 0 ${sweep} ${n2(tx)} ${n2(ty)}"/>`;
    };
    if (o.type === 'single') {
      const Hn = o.hingeAtA ? o.A : o.B;
      const J = o.hingeAtA ? o.B : o.A;
      out.push(leaf(Hn, J, o.width));
    } else if (o.type === 'double') {
      const mid = o.mid;
      out.push(leaf(o.A, mid, o.width / 2) + leaf(o.B, mid, o.width / 2));
    } else if (o.type === 'sliding') {
      const lt = 0.05;
      const off = t * 0.22;
      const a2 = G.add(o.A, G.mul(o.dir, o.width * 0.52));
      const quad = [q(o.A, off + lt / 2), q(a2, off + lt / 2), q(a2, off - lt / 2), q(o.A, off - lt / 2)];
      out.push(`<path class="door-leaf" d="${pathOf(quad.map(P))}"/><path class="door-arc" d="M${P(q(o.A, -off)).map(n2).join(' ')}L${P(q(o.B, -off)).map(n2).join(' ')}"/>`);
    }
  }
  out.push('</g></g>');

  // Room labels.
  out.push('<g class="labels">');
  const obstacles = obstaclesOf(plan);
  for (const r of plan.rooms) out.push(roomLabel(r, ctx, obstacles));
  out.push('</g>');

  // Overall dimensions, wall face to wall face.
  const fx0 = b.faceMinX, fy0 = b.faceMinY;
  const fx1 = fx0 + b.wallsW, fy1 = fy0 + b.wallsH;
  const topY = Math.min(py(b.minY), py(fy0));
  const leftX = Math.min(px(b.minX), px(fx0));
  const ds = theme.metrics.dimSize * f;
  out.push(dimension([px(fx0), py(fy0)], [px(fx1), py(fy0)], 5.4 * f + (py(fy0) - topY), fmtLength(b.wallsW, units), f, false, ds));
  out.push(dimension([px(fx0), py(fy1)], [px(fx0), py(fy0)], 5.4 * f + (px(fx0) - leftX), fmtLength(b.wallsH, units), f, true, ds));

  // Title block.
  const cellH = tb.h - 5.6 * f;
  const infoW = 56 * f, northW = 22 * f, scaleW = 60 * f;
  const xInfo = tb.x + tb.w - infoW;
  const xNorth = xInfo - northW;
  const xScale = xNorth - scaleW;
  const titleW = xScale - tb.x;
  const m = theme.metrics;
  out.push(`<rect class="tb-bg" x="${n2(tb.x)}" y="${n2(tb.y)}" width="${n2(tb.w)}" height="${n2(tb.h)}"/>`);
  out.push(`<path class="tb-line" d="M${n2(tb.x)} ${n2(tb.y)}h${n2(tb.w)}M${n2(tb.x)} ${n2(tb.y + cellH)}h${n2(tb.w)}M${n2(xScale)} ${n2(tb.y)}v${n2(cellH)}M${n2(xNorth)} ${n2(tb.y)}v${n2(cellH)}M${n2(xInfo)} ${n2(tb.y)}v${n2(cellH)}"/>`);
  // Title cell.
  const tx = tb.x + 5 * f;
  const maxTitle = titleW - 10 * f;
  out.push(T('tb-kicker', tx, tb.y + 6.2 * f, 2.1 * f, 'FLOOR PLAN'));
  let tSize = 6.6 * f;
  const tcw = m.titleCharW;
  let tLines = [model.title];
  if (textWidth(model.title, tSize, tcw) > maxTitle) {
    tSize = 5.2 * f;
    tLines = wrapText(model.title, 2);
    const widest = (s) => Math.max(...tLines.map((l) => textWidth(l, s, tcw)));
    while (widest(tSize) > maxTitle && tSize > 2.6 * f) tSize *= 0.95;
    if (tLines.length === 1 || widest(tSize) > maxTitle) tLines = [clip(model.title, maxTitle, tSize, tcw)];
  }
  let ty = tb.y + 6.2 * f + tSize * 1.02 + 1.6 * f;
  for (const line of tLines) {
    out.push(`<text class="tb-title" x="${n2(tx)}" y="${n2(ty)}" font-size="${n2(tSize)}" data-fs="${n2(tSize)}" data-max="${n2(maxTitle)}">${esc(line)}</text>`);
    ty += tSize * 1.08;
  }
  if (model.subtitle) out.push(T('tb-sub', tx, ty + 0.6 * f, 2.7 * f, clip(model.subtitle, maxTitle, 2.7 * f, 0.54)));
  // The name of the floor heads the sheet, top left, above the plan.
  if (plan.name) out.push(T('tb-plan', frame.x + 6 * f, frame.y + 9.6 * f, 4.4 * f, plan.name, ` data-fs="${n2(4.4 * f)}" data-max="${n2(region.w * 0.5)}"`));
  // Scale cell.
  const sx = xScale + 5 * f;
  out.push(T('tb-kicker', sx, tb.y + 6.2 * f, 2.1 * f, 'SCALE'));
  out.push(T('tb-big', sx, tb.y + 6.2 * f + 6.4 * f + 0.6 * f, 6.4 * f, `1:${den}`));
  if (units === 'ft') out.push(T('tb-small', sx + 21 * f, tb.y + 6.2 * f + 6.0 * f, 2.1 * f, scaleLabel(den, units).replace(/ \(.*/, ''), ` data-fs="${n2(2.1 * f)}" data-max="${n2(scaleW - 26 * f)}"`));
  else out.push(T('tb-small', sx + 21 * f, tb.y + 6.2 * f + 6.0 * f, 2.1 * f, 'print at 100%',` data-fs="${n2(2.1 * f)}" data-max="${n2(scaleW - 26 * f)}"`));
  const bar = scaleBar(units, k, scaleW - 13 * f);
  const by = tb.y + cellH - 9.2 * f;
  const bh = 1.7 * f;
  for (let i = 0; i < bar.segs; i++) {
    const x0 = sx + (bar.mm / bar.segs) * i;
    out.push(`<rect class="${i % 2 ? 'sb-b' : 'sb-a'}" x="${n2(x0)}" y="${n2(by)}" width="${n2(bar.mm / bar.segs)}" height="${n2(bh)}"/>`);
  }
  for (let i = 0; i <= bar.segs; i++) {
    const v = bar.step * i;
    const label = `${Number.isInteger(v) ? v : v.toFixed(1)}${i === bar.segs ? (units === 'ft' ? ' ft' : ' m') : ''}`;
    out.push(`<text class="sb-text" x="${n2(sx + (bar.mm / bar.segs) * i)}" y="${n2(by + bh + 3.3 * f)}" font-size="${n2(2.1 * f)}" text-anchor="${i === bar.segs ? 'start' : 'middle'}">${esc(label)}</text>`);
  }
  // North cell.
  out.push(northArrow(xNorth + northW / 2, tb.y + cellH / 2 + 0.6 * f, 6.4 * f, model.north, f));
  // Info cell.
  const rows = [
    ['Sheet', `${pi + 1} of ${model.plans.length}`],
    ['Paper', `${PAPERS[sheet.paperId].label}, ${sheet.orientation}`],
    ['Net area', fmtArea(plan.netArea, units)],
  ];
  if (model.drawnBy) rows.push(['Drawn by', model.drawnBy]);
  const dateRev = [model.date, model.revision ? `rev ${model.revision}` : ''].filter(Boolean).join(' · ');
  if (dateRev) rows.push(['Date', dateRev]);
  const rowH = Math.min(5.3 * f, (cellH - 6 * f) / Math.max(rows.length, 1));
  rows.forEach(([key, val], i) => {
    const y = tb.y + 6.2 * f + i * rowH;
    out.push(T('tb-key', xInfo + 4 * f, y, 2.1 * f, key.toUpperCase()));
    const maxV = infoW - 8 * f - 17 * f;
    const vs = fitSize(val, maxV, 2.7 * f, 1.6 * f, m.charW);
    out.push(`<text class="tb-val" x="${n2(xInfo + infoW - 4 * f)}" y="${n2(y)}" font-size="${n2(vs)}" text-anchor="end" data-fs="${n2(vs)}" data-max="${n2(maxV + 4 * f)}">${esc(val)}</text>`);
  });
  // Disclaimer row.
  out.push(T('disclaimer', tx, tb.y + tb.h - 1.9 * f, 1.95 * f, DISCLAIMER, ` data-fs="${n2(1.95 * f)}" data-max="${n2(tb.w - 10 * f)}"`));
  out.push('</svg>');
  return out.join('');
}

function page({ model, themes, sheet, body, webfonts, lang }) {
  const l = lang || model.lang || 'en';
  return `<!doctype html>
<html lang="${esc(l)}" dir="${langDir(l)}" data-fit="pending">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(model.title)}</title>
${webfonts ? fontLink(themes) : ''}
<style>
@page{size:${n2(sheet.W)}mm ${n2(sheet.H)}mm;margin:0}
${BASE_CSS}
${themes.map((t) => t.css).join('\n')}
</style>
</head>
<body>
<svg class="defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>${themes.map((t) => (t.defs ? t.defs() : '')).join('')}</defs></svg>
${body}
<script>${FIT_SCRIPT}</script>
</body>
</html>
`;
}

function build(doc, overrides) {
  const { errors, model } = compile(doc);
  if (errors.length) throw new Error(`the plan has ${errors.length} problem${errors.length > 1 ? 's' : ''}; run validate first:\n  - ${errors.join('\n  - ')}`);
  if (overrides.paper && !PAPERS[overrides.paper]) throw new Error(`unknown paper "${overrides.paper}"; use one of: ${PAPER_IDS.join(', ')}`);
  const sheet = chooseSheet(model, overrides);
  if (!sheet.fits) {
    throw new Error(`the plan does not fit ${PAPERS[sheet.paperId].label} at ${scaleLabel(sheet.den, model.units)}; use "scale: auto" or a bigger paper`);
  }
  return { model, sheet };
}

const sheetShell = (theme, sheet, inner) =>
  `<section class="sheet theme-${theme.id}" style="--w:${n2(sheet.W)}mm;--h:${n2(sheet.H)}mm;--ar:${(sheet.W / sheet.H).toFixed(5)}">${inner}</section>`;

/**
 * Render every plan, one sheet each. Options (theme, paper, orientation, scale) override the document.
 * Returns { html, info } where info states what was drawn.
 */
export function renderPlans(doc, { theme, paper, orientation, scale, webfonts = true } = {}) {
  const { model, sheet } = build(doc, { paper, orientation, scale });
  const t = pickTheme(theme || model.theme || DEFAULT_THEME);
  const body = model.plans.map((plan, i) => sheetShell(t, sheet, sheetSvg(model, plan, i, sheet, t))).join('\n');
  const info = {
    theme: t.id,
    paper: PAPERS[sheet.paperId].label,
    orientation: sheet.orientation,
    scale: scaleLabel(sheet.den, model.units),
    denominator: sheet.den,
    sheets: model.plans.length,
  };
  return { html: page({ model, themes: [t], sheet, body, webfonts }), info };
}

/** Render the first plan in several themes side by side, for the user to pick one. */
export function renderPreview(doc, { themes = THEME_IDS, paper, orientation, scale, webfonts = true } = {}) {
  const { model, sheet } = build(doc, { paper, orientation, scale });
  const list = themes.map(pickTheme);
  const body = `<div class="preview-row">${list
    .map((t) => `<figure class="preview">${sheetShell(t, sheet, sheetSvg(model, model.plans[0], 0, sheet, t))}<figcaption>${esc(t.id)} <span>· ${esc(t.label)}</span></figcaption></figure>`)
    .join('\n')}</div>`;
  return page({ model, themes: list, sheet, body, webfonts });
}
