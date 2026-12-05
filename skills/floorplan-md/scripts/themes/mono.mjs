// Mono: the modern architect's sheet. Pure black on white, solid walls, hairline
// furniture, wide-tracked grotesk capitals, monospace figures and crop marks.

import { themeCss } from './kit.mjs';

const INK = '#0a0a0a';
const GREY = '#6d6d6d';
const GROT = '"Hanken Grotesk","Helvetica Neue",Arial,"Noto Sans Arabic","Noto Sans JP",sans-serif';
const MONO = '"DM Mono","SF Mono",Menlo,"Courier New",monospace';

export default {
  id: 'mono',
  label: 'Monochrome architect',
  mood: 'Black on white: solid walls, hairline furniture, wide capitals, monospace figures and crop marks.',
  fonts: ['Hanken+Grotesk:wght@400;600;700;800', 'DM+Mono:wght@400;500'],
  metrics: { nameSize: 2.4, charW: 0.6, tracking: 0.18, caps: true, numW: 0.6, titleCharW: 0.56 },
  defs: () =>
    `<pattern id="fp-mono-dots" width="1.4" height="1.4" patternUnits="userSpaceOnUse"><circle cx=".7" cy=".7" r=".13" fill="#0a0a0a" opacity=".55"/></pattern>` +
    `<pattern id="fp-mono-lines" width="1.2" height="1.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width=".1" height="1.2" fill="#0a0a0a" opacity=".5"/></pattern>`,
  decor: ({ W, H, frame, tb }) => {
    const m = frame.x;
    const c = 4;
    const marks = [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]
      .map(([x, y, sx, sy]) => `M${x - sx * (c + 2)} ${y}h${sx * c}M${x} ${y - sy * (c + 2)}v${sy * c}`)
      .join('');
    return `<path class="deco" d="${marks}"/><rect class="deco-bar" x="${tb.x}" y="${tb.y - 0.6}" width="${tb.w}" height="1.2"/>`;
  },
  css: themeCss('mono', {
    paper: '#ffffff',
    frame: { stroke: 'none', w: 0 },
    rooms: { living: 'none', bedroom: 'none', kitchen: 'none', dining: 'none', bath: 'none', hall: 'none', office: 'none', storage: 'url(#fp-mono-lines)', outdoor: 'url(#fp-mono-dots)', public: '#f6f6f6', other: 'none' },
    furn: { fill: 'none', stroke: INK, w: 0.13, dark: '#d8d8d8', water: 'none' },
    wall: { fill: INK, outline: INK, ow: 0.05 },
    win: { fill: '#ffffff', stroke: INK, w: 0.16, glass: INK, gw: 0.13 },
    door: { leaf: INK, arc: INK, w: 0.13 },
    name: { family: GROT, weight: 700, caps: true, tracking: 0.18, fill: INK },
    area: { family: MONO, weight: 400, fill: GREY },
    dims: { family: MONO, weight: 400, fill: '#9a9a9a' },
    furnLabel: { family: MONO, weight: 500, fill: INK },
    dim: { stroke: INK, w: 0.13 },
    dimText: { family: MONO, weight: 400, fill: INK },
    tb: {
      bg: '#ffffff',
      line: INK,
      lineW: 0.18,
      kicker: { family: MONO, weight: 500, tracking: 0.26, fill: GREY },
      title: { family: GROT, weight: 800, tracking: -0.01, fill: INK },
      sub: { family: MONO, weight: 400, fill: GREY },
      plan: { family: GROT, weight: 700, caps: true, tracking: 0.2, fill: INK },
      key: { family: MONO, weight: 400, tracking: 0.14, fill: GREY },
      val: { family: MONO, weight: 500, fill: INK },
      big: { family: GROT, weight: 800, fill: INK },
      small: { family: MONO, weight: 400, fill: GREY },
      disclaimer: { family: MONO, weight: 400, fill: GREY },
    },
    sb: { a: INK, b: '#ffffff', stroke: INK, w: 0.18, text: { family: MONO, weight: 400, fill: INK } },
    north: { ring: INK, w: 0.22, a: INK, b: '#ffffff', n: { family: GROT, weight: 800, fill: INK } },
    extra: `.theme-mono .deco{fill:none;stroke:${INK};stroke-width:.2}\n.theme-mono .deco-bar{fill:${INK}}`,
  }),
};
