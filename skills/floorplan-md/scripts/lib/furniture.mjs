// Furniture symbols. Each symbol is drawn in its own box (width x depth, in metres),
// then placed on the sheet in millimetres. Style comes from the theme's CSS classes:
//   f  outline with a fill     fl  outline only     fd  darker fill     fw  light "water" fill
// The "top" of a symbol is its back: the head of a bed, the back of a sofa, the cistern of a toilet.

/** Catalogue: type -> [width, depth] in metres. */
export const FURNITURE = {
  'bed-single': [0.9, 2.0],
  'bed-double': [1.6, 2.0],
  'bed-king': [1.8, 2.0],
  cot: [0.65, 1.2],
  sofa: [2.0, 0.9],
  loveseat: [1.5, 0.9],
  armchair: [0.85, 0.85],
  'coffee-table': [1.0, 0.55],
  'table-rect': [1.6, 0.9],
  'table-round': [1.0, 1.0],
  chair: [0.45, 0.45],
  desk: [1.4, 0.7],
  wardrobe: [1.8, 0.6],
  bookcase: [1.0, 0.3],
  'tv-unit': [1.4, 0.4],
  piano: [1.5, 0.6],
  counter: [2.0, 0.6],
  island: [1.8, 0.9],
  bar: [3.0, 0.7],
  sink: [0.8, 0.5],
  hob: [0.6, 0.6],
  fridge: [0.65, 0.65],
  washer: [0.6, 0.6],
  bath: [1.7, 0.75],
  shower: [0.9, 0.9],
  toilet: [0.4, 0.7],
  basin: [0.55, 0.45],
  stairs: [1.0, 2.8],
  plant: [0.45, 0.45],
  rug: [2.0, 1.4],
  stage: [4.0, 2.0],
};
export const FURNITURE_TYPES = Object.keys(FURNITURE);
export const CHAIR_TYPES = ['table-rect', 'table-round', 'desk', 'bar'];

const r2 = (x) => Math.round(x * 100) / 100;
const RAD = Math.PI / 180;

/** A transform from a symbol's box (metres) to the sheet (mm). `cx, cy` is the box centre on the sheet. */
function frame(cx, cy, k, w, h, rot) {
  const c = Math.cos(rot * RAD);
  const s = Math.sin(rot * RAD);
  return (u, v) => {
    const dx = (u - w / 2) * k;
    const dy = (v - h / 2) * k;
    return [r2(cx + dx * c - dy * s), r2(cy + dx * s + dy * c)];
  };
}

const pt = ([x, y]) => `${x} ${y}`;

function rect(T, k, u, v, w, h, cls, r = 0) {
  if (r <= 0) return `<path class="${cls}" d="M${pt(T(u, v))}L${pt(T(u + w, v))}L${pt(T(u + w, v + h))}L${pt(T(u, v + h))}Z"/>`;
  r = Math.min(r, w / 2, h / 2);
  const R = r2(r * k);
  const A = (x, y) => `A${R} ${R} 0 0 1 ${pt(T(x, y))}`;
  return `<path class="${cls}" d="M${pt(T(u + r, v))}L${pt(T(u + w - r, v))}${A(u + w, v + r)}L${pt(T(u + w, v + h - r))}${A(u + w - r, v + h)}L${pt(T(u + r, v + h))}${A(u, v + h - r)}L${pt(T(u, v + r))}${A(u + r, v)}Z"/>`;
}

const circle = (T, k, u, v, r, cls) => {
  const [x, y] = T(u, v);
  return `<circle class="${cls}" cx="${x}" cy="${y}" r="${r2(r * k)}"/>`;
};

function ellipse(T, k, rot, u, v, rx, ry, cls) {
  const [x, y] = T(u, v);
  return `<ellipse class="${cls}" cx="${x}" cy="${y}" rx="${r2(rx * k)}" ry="${r2(ry * k)}" transform="rotate(${r2(rot)} ${x} ${y})"/>`;
}

const line = (T, u1, v1, u2, v2, cls = 'fl') => `<path class="${cls}" d="M${pt(T(u1, v1))}L${pt(T(u2, v2))}"/>`;

function arrow(T, k, u1, v1, u2, v2) {
  const [x1, y1] = T(u1, v1);
  const [x2, y2] = T(u2, v2);
  const a = Math.atan2(y2 - y1, x2 - x1);
  const hl = 0.18 * k;
  const p = (da) => `${r2(x2 - hl * Math.cos(a + da))} ${r2(y2 - hl * Math.sin(a + da))}`;
  return `<path class="fl" d="M${x1} ${y1}L${x2} ${y2}M${p(0.5)}L${x2} ${y2}L${p(-0.5)}"/><circle class="fd" cx="${x1}" cy="${y1}" r="${r2(0.05 * k)}"/>`;
}

/** One chair, centred at (cx, cy) on the sheet. `rot` turns its back away from the table. */
function chairAt(cx, cy, k, rot) {
  const w = 0.45, h = 0.45;
  const T = frame(cx, cy, k, w, h, rot);
  return `<g>${rect(T, k, 0, 0.07, w, h - 0.07, 'f', 0.07)}${rect(T, k, 0.04, 0, w - 0.08, 0.1, 'fd', 0.04)}</g>`;
}

function chairsAround(item, T, k) {
  const n = Math.max(0, Math.min(24, item.chairs | 0));
  if (!n) return '';
  const { w, h, rot } = item;
  const out = [];
  const gap = 0.225 + 0.02;
  const place = (u, v, back) => {
    const [x, y] = T(u, v);
    // `back` is the direction the chair back faces, in the table's own frame; turn it with the table.
    out.push(chairAt(x, y, k, rot + (Math.atan2(back[0], -back[1]) / RAD)));
  };
  if (item.type === 'table-round') {
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n - Math.PI / 2;
      const R = w / 2 + gap;
      place(w / 2 + R * Math.cos(a), h / 2 + R * Math.sin(a), [Math.cos(a), Math.sin(a)]);
    }
  } else if (w >= h) {
    const top = item.type === 'desk' ? Math.floor(n / 2) : Math.ceil(n / 2);
    const bottom = n - top;
    for (let i = 0; i < top; i++) place((w * (i + 1)) / (top + 1), -gap, [0, -1]);
    for (let i = 0; i < bottom; i++) place((w * (i + 1)) / (bottom + 1), h + gap, [0, 1]);
  } else {
    const left = Math.ceil(n / 2);
    const right = n - left;
    for (let i = 0; i < left; i++) place(-gap, (h * (i + 1)) / (left + 1), [-1, 0]);
    for (let i = 0; i < right; i++) place(w + gap, (h * (i + 1)) / (right + 1), [1, 0]);
  }
  return out.join('');
}

function bed(T, k, w, h) {
  const pillows = w > 1.25 ? [[0.08, (w - 0.24) / 2], [0.16 + (w - 0.24) / 2, (w - 0.24) / 2]] : [[0.1, w - 0.2]];
  return (
    rect(T, k, 0, 0, w, h, 'f', 0.04) +
    rect(T, k, 0.04, 0.32 * h, w - 0.08, 0.68 * h - 0.04, 'fw', 0.03) +
    pillows.map(([u, pw]) => rect(T, k, u, 0.06, pw, 0.38, 'fd', 0.07)).join('') +
    line(T, 0.04, 0.32 * h, w - 0.04, 0.32 * h)
  );
}

function sofa(T, k, w, h, seats) {
  let out = rect(T, k, 0, 0, w, h, 'f', 0.08) + rect(T, k, 0, 0, w, h * 0.3, 'fd', 0.08);
  const arm = Math.min(0.16, w * 0.14);
  out += rect(T, k, 0, 0, arm, h, 'fd', 0.06) + rect(T, k, w - arm, 0, arm, h, 'fd', 0.06);
  for (let i = 1; i < seats; i++) {
    const u = arm + ((w - 2 * arm) * i) / seats;
    out += line(T, u, h * 0.3, u, h - 0.02);
  }
  return out;
}

/** The SVG for one furniture item. `item` holds metres: x, y (top-left of the box), w, h, rot, type, label. */
export function drawFurniture(item, k, origin) {
  const { type, w, h, rot } = item;
  const cx = origin[0] + (item.x + w / 2) * k;
  const cy = origin[1] + (item.y + h / 2) * k;
  const T = frame(cx, cy, k, w, h, rot);
  let g = '';
  switch (type) {
    case 'bed-single':
    case 'bed-double':
    case 'bed-king':
      g = bed(T, k, w, h);
      break;
    case 'cot':
      g = rect(T, k, 0, 0, w, h, 'f', 0.05) + rect(T, k, 0.05, 0.05, w - 0.1, h - 0.1, 'fw', 0.04);
      break;
    case 'sofa':
      g = sofa(T, k, w, h, Math.max(2, Math.round(w / 0.75)));
      break;
    case 'loveseat':
      g = sofa(T, k, w, h, 2);
      break;
    case 'armchair':
      g = sofa(T, k, w, h, 1);
      break;
    case 'coffee-table':
      g = rect(T, k, 0, 0, w, h, 'f', 0.06);
      break;
    case 'table-rect':
      g = rect(T, k, 0, 0, w, h, 'f', 0.03);
      break;
    case 'table-round':
      g = circle(T, k, w / 2, h / 2, Math.min(w, h) / 2, 'f');
      break;
    case 'chair':
      g = rect(T, k, 0, 0.07 * h / 0.45, w, h - 0.07 * h / 0.45, 'f', 0.07) + rect(T, k, 0.04, 0, w - 0.08, 0.1, 'fd', 0.04);
      break;
    case 'desk':
      g = rect(T, k, 0, 0, w, h, 'f', 0.02) + line(T, w * 0.62, 0, w * 0.62, h) + rect(T, k, w * 0.62, 0, w * 0.38, h, 'fl');
      break;
    case 'wardrobe': {
      g = rect(T, k, 0, 0, w, h, 'f');
      const n = Math.max(1, Math.round(Math.max(w, h) / 0.9));
      for (let i = 0; i < n; i++) {
        if (w >= h) g += line(T, (w * i) / n, 0, (w * (i + 1)) / n, h) + line(T, (w * (i + 1)) / n, 0, (w * i) / n, h);
        else g += line(T, 0, (h * i) / n, w, (h * (i + 1)) / n) + line(T, w, (h * i) / n, 0, (h * (i + 1)) / n);
      }
      break;
    }
    case 'bookcase': {
      g = rect(T, k, 0, 0, w, h, 'f');
      const n = Math.max(2, Math.round(w / 0.25));
      for (let i = 1; i < n; i++) g += line(T, (w * i) / n, 0, (w * i) / n, h);
      break;
    }
    case 'tv-unit':
      g = rect(T, k, 0, 0, w, h, 'f') + rect(T, k, w * 0.3, h * 0.2, w * 0.4, h * 0.2, 'fd');
      break;
    case 'piano':
      g = rect(T, k, 0, 0, w, h, 'f', 0.03) + rect(T, k, 0.04, h * 0.62, w - 0.08, h * 0.34, 'fw');
      break;
    case 'counter':
    case 'island':
    case 'bar':
      g = rect(T, k, 0, 0, w, h, 'f', type === 'bar' ? 0.12 : 0.02) + rect(T, k, 0.04, 0.04, w - 0.08, h - 0.08, 'fl', type === 'bar' ? 0.09 : 0.01);
      break;
    case 'sink': {
      const bw = Math.max(0.2, w * 0.5 - 0.08);
      g = rect(T, k, 0, 0, w, h, 'f') + rect(T, k, 0.06, 0.06, bw, h - 0.12, 'fw', 0.06) + rect(T, k, 0.06 + bw + 0.06, 0.06, Math.max(0.1, w * 0.3 - 0.06), h - 0.12, 'fw', 0.06) + circle(T, k, w - 0.1, h / 2, 0.025, 'fd');
      break;
    }
    case 'hob': {
      g = rect(T, k, 0, 0, w, h, 'f', 0.02);
      const r = Math.min(w, h) * 0.17;
      for (const [a, b] of [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]]) g += circle(T, k, w * a, h * b, r, 'fl');
      break;
    }
    case 'fridge':
      g = rect(T, k, 0, 0, w, h, 'f', 0.02) + line(T, 0, h * 0.22, w, h * 0.22) + line(T, w * 0.12, h * 0.1, w * 0.12, h * 0.18, 'fd');
      break;
    case 'washer':
      g = rect(T, k, 0, 0, w, h, 'f', 0.02) + circle(T, k, w / 2, h * 0.55, Math.min(w, h) * 0.3, 'fw');
      break;
    case 'bath':
      g = rect(T, k, 0, 0, w, h, 'f', 0.07) + rect(T, k, 0.07, 0.07, w - 0.14, h - 0.14, 'fw', Math.min(0.3, (h - 0.14) / 2)) + circle(T, k, w - 0.2, h / 2, 0.035, 'fd');
      break;
    case 'shower':
      g = rect(T, k, 0, 0, w, h, 'f') + line(T, 0, 0, w, h) + circle(T, k, w / 2, h / 2, 0.05, 'fd');
      break;
    case 'toilet': {
      const th = Math.min(h * 0.3, 0.22);
      g = rect(T, k, w * 0.08, 0, w * 0.84, th, 'f', 0.03) + ellipse(T, k, rot, w / 2, th + (h - th) / 2 - 0.01, w * 0.44, (h - th) / 2, 'f') + ellipse(T, k, rot, w / 2, th + (h - th) / 2, w * 0.28, (h - th) * 0.36, 'fw');
      break;
    }
    case 'basin':
      g = rect(T, k, 0, 0, w, h, 'f', 0.08) + ellipse(T, k, rot, w / 2, h * 0.56, w * 0.34, h * 0.32, 'fw') + circle(T, k, w / 2, h * 0.14, 0.02, 'fd');
      break;
    case 'stairs': {
      g = rect(T, k, 0, 0, w, h, 'f');
      const n = Math.max(3, Math.round(h / 0.27));
      for (let i = 1; i < n; i++) g += line(T, 0, (h * i) / n, w, (h * i) / n);
      const up = item.direction !== 'down';
      g += arrow(T, k, w / 2, up ? h - 0.15 : 0.15, w / 2, up ? 0.2 : h - 0.2);
      break;
    }
    case 'plant': {
      g = circle(T, k, w / 2, h / 2, w / 2, 'fd');
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        g += line(T, w / 2, h / 2, w / 2 + (w / 2) * 0.9 * Math.cos(a), h / 2 + (h / 2) * 0.9 * Math.sin(a), 'fw');
      }
      break;
    }
    case 'rug':
      g = rect(T, k, 0, 0, w, h, 'rug', 0.03) + rect(T, k, 0.12, 0.12, w - 0.24, h - 0.24, 'rug', 0.02);
      break;
    case 'stage':
      g = rect(T, k, 0, 0, w, h, 'fd') + rect(T, k, 0.08, 0.08, w - 0.16, h - 0.16, 'fl');
      break;
    default:
      g = rect(T, k, 0, 0, w, h, 'f');
  }
  if (CHAIR_TYPES.includes(type) && item.chairs) g += chairsAround(item, T, k);
  return { svg: `<g>${g}</g>`, center: [cx, cy] };
}
