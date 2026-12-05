// Estate: the clean brochure plan. White sheet, soft floor tints by room type,
// charcoal walls, small tracked capitals, and a navy title band with a serif title.

import { themeCss } from './kit.mjs';

const INK = '#1b2433';
const WALL = '#262c38';
const NAVY = '#14213d';
const GOLD = '#c2a063';
const SANS = '"Figtree","Helvetica Neue",Arial,"Noto Sans Arabic","Noto Sans JP",sans-serif';
const SERIF = '"DM Serif Display","Playfair Display",Georgia,"Noto Naskh Arabic","Noto Serif JP",serif';

export default {
  id: 'estate',
  label: 'Estate brochure',
  mood: 'Clean agent brochure: soft floor tints, charcoal walls, tracked capitals and a navy title band.',
  fonts: ['Figtree:wght@400;500;600;700', 'DM+Serif+Display'],
  metrics: { nameSize: 2.6, charW: 0.56, tracking: 0.12, caps: true, numW: 0.56, titleCharW: 0.5 },
  decor: ({ frame, tb }) =>
    `<rect class="deco" x="${frame.x}" y="${frame.y}" width="${frame.w}" height="1.1"/>` +
    `<path class="deco-gold" d="M${frame.x} ${tb.y - 0.01}h${frame.w}"/>`,
  css: themeCss('estate', {
    paper: '#fffefc',
    frame: { stroke: NAVY, w: 0.35 },
    rooms: { living: '#f0e8da', bedroom: '#e6ecf3', kitchen: '#f5ecd8', dining: '#f0e8da', bath: '#d9e8ef', hall: '#eeece6', office: '#e7edde', storage: '#ebebe8', outdoor: '#d6e7cd', public: '#f0e2d0', other: '#eeede9' },
    furn: { fill: '#ffffff', stroke: '#8d96a4', w: 0.2, dark: '#d3d9e2', water: '#cde2ee' },
    wall: { fill: WALL, outline: WALL, ow: 0.1 },
    win: { fill: '#ffffff', stroke: WALL, w: 0.22, glass: '#4f87aa', gw: 0.22 },
    door: { leaf: WALL, arc: '#7a8494', w: 0.18 },
    name: { family: SANS, weight: 700, caps: true, tracking: 0.12, fill: INK },
    area: { family: SANS, weight: 400, fill: '#586273' },
    dims: { family: SANS, weight: 400, fill: '#8a93a2' },
    furnLabel: { family: SANS, weight: 700, fill: INK },
    dim: { stroke: '#8d96a4', w: 0.2 },
    dimText: { family: SANS, weight: 500, fill: '#586273' },
    tb: {
      bg: NAVY,
      line: 'rgba(255,255,255,.28)',
      lineW: 0.25,
      kicker: { family: SANS, weight: 700, tracking: 0.24, fill: GOLD },
      title: { family: SERIF, weight: 400, fill: '#ffffff' },
      sub: { family: SANS, weight: 400, fill: '#cbd3e2' },
      plan: { family: SANS, weight: 700, caps: true, tracking: 0.2, fill: NAVY },
      key: { family: SANS, weight: 600, tracking: 0.14, fill: GOLD },
      val: { family: SANS, weight: 600, fill: '#ffffff' },
      big: { family: SERIF, weight: 400, fill: '#ffffff' },
      small: { family: SANS, weight: 400, fill: '#cbd3e2' },
      disclaimer: { family: SANS, weight: 400, fill: '#aab4c8' },
    },
    sb: { a: '#ffffff', b: NAVY, stroke: '#ffffff', w: 0.2, text: { family: SANS, weight: 500, fill: '#ffffff' } },
    north: { ring: '#ffffff', w: 0.3, a: GOLD, b: '#ffffff', n: { family: SANS, weight: 700, fill: '#ffffff' } },
    extra: `.theme-estate .deco{fill:${NAVY}}\n.theme-estate .deco-gold{fill:none;stroke:${GOLD};stroke-width:.7}`,
  }),
};
