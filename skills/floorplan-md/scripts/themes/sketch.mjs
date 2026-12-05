// Sketch: a plan drawn by hand on graph paper. Wobbly pencil lines, marker-yellow
// room washes, shaded walls and handwriting for every label.

import { themeCss } from './kit.mjs';

const GRAPHITE = '#33363b';
const PENCIL_BLUE = '#2f64b0';
const HAND = '"Patrick Hand","Kalam","Comic Sans MS","Noto Sans Arabic","Noto Sans JP",cursive';
const SCRIPT = '"Caveat","Patrick Hand","Comic Sans MS","Noto Sans Arabic","Noto Sans JP",cursive';

export default {
  id: 'sketch',
  label: 'Hand-drawn sketch',
  mood: 'Pencil on graph paper: wobbly lines, marker washes and handwriting.',
  fonts: ['Caveat:wght@500;700', 'Patrick+Hand'],
  metrics: { nameSize: 3.8, charW: 0.42, tracking: 0, caps: false, numW: 0.4, titleCharW: 0.4, areaScale: 1.0, dimSize: 3.6 },
  defs: () =>
    `<filter id="fp-sketch-rough" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="11" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="0.75" xChannelSelector="R" yChannelSelector="G"/></filter>` +
    `<pattern id="fp-sketch-hatch" width="1.3" height="1.3" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><rect width=".26" height="1.3" fill="#8b8f96" opacity=".7"/></pattern>` +
    `<pattern id="fp-sketch-grid" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M5 0H0V5" fill="none" stroke="#9cc4e8" stroke-opacity=".38" stroke-width=".13"/></pattern>`,
  decor: ({ W, H }) => `<rect width="${W}" height="${H}" fill="url(#fp-sketch-grid)"/>`,
  css: themeCss('sketch', {
    paper: '#fdfcf8',
    frame: { stroke: GRAPHITE, w: 0.45, extra: 'stroke-linejoin:round' },
    rooms: { living: 'rgba(255,208,84,.42)', bedroom: 'rgba(122,178,255,.32)', kitchen: 'rgba(255,150,110,.3)', dining: 'rgba(255,208,84,.32)', bath: 'rgba(100,212,196,.38)', hall: 'rgba(190,190,190,.26)', office: 'rgba(160,206,120,.36)', storage: 'rgba(200,200,200,.22)', outdoor: 'rgba(120,200,110,.36)', public: 'rgba(255,150,176,.3)', other: 'rgba(225,225,214,.3)' },
    furn: { fill: 'rgba(255,255,255,.55)', stroke: GRAPHITE, w: 0.24, dark: 'rgba(60,62,68,.3)', water: 'rgba(60,120,200,.22)' },
    wall: { fill: '#43464c', outline: GRAPHITE, ow: 0.2, hatch: 'fp-sketch-hatch' },
    win: { fill: '#fdfcf8', stroke: GRAPHITE, w: 0.26, glass: PENCIL_BLUE, gw: 0.24 },
    door: { leaf: GRAPHITE, arc: GRAPHITE, w: 0.2, dash: '.9 .7' },
    name: { family: HAND, weight: 400, fill: GRAPHITE },
    area: { family: SCRIPT, weight: 700, fill: PENCIL_BLUE },
    dims: { family: HAND, weight: 400, fill: '#6f737a' },
    furnLabel: { family: HAND, weight: 400, fill: GRAPHITE },
    dim: { stroke: PENCIL_BLUE, w: 0.24 },
    dimText: { family: SCRIPT, weight: 700, fill: PENCIL_BLUE },
    tb: {
      bg: 'rgba(253,252,248,.9)',
      bgStroke: 'none',
      line: GRAPHITE,
      lineW: 0.35,
      kicker: { family: HAND, weight: 400, caps: true, tracking: 0.2, fill: '#6f737a' },
      title: { family: SCRIPT, weight: 700, fill: GRAPHITE },
      sub: { family: HAND, weight: 400, fill: '#585c63' },
      plan: { family: SCRIPT, weight: 700, fill: PENCIL_BLUE },
      key: { family: HAND, weight: 400, caps: true, tracking: 0.1, fill: '#6f737a' },
      val: { family: HAND, weight: 400, fill: GRAPHITE },
      big: { family: SCRIPT, weight: 700, fill: GRAPHITE },
      small: { family: HAND, weight: 400, fill: '#6f737a' },
      disclaimer: { family: HAND, weight: 400, fill: '#6f737a' },
    },
    sb: { a: GRAPHITE, b: '#fdfcf8', stroke: GRAPHITE, w: 0.3, text: { family: HAND, weight: 400, fill: GRAPHITE } },
    north: { ring: GRAPHITE, w: 0.35, a: GRAPHITE, b: '#fdfcf8', n: { family: SCRIPT, weight: 700, fill: GRAPHITE } },
    rough: 'fp-sketch-rough',
  }),
};
