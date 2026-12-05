// Blueprint: white linework on drafting-room blue. A fine grid, hatched walls,
// condensed capitals for room names and monospace figures, like a cyanotype print.

import { themeCss } from './kit.mjs';

const BG = '#0e3a6e';
const INK = '#eaf3ff';
const SOFT = '#8fc0f2';
const MONO = '"IBM Plex Mono","SF Mono",Menlo,"Courier New",monospace';
const COND = '"Barlow Condensed","Arial Narrow","Noto Sans Arabic","Noto Sans JP",sans-serif';

export default {
  id: 'blueprint',
  label: 'Blueprint',
  mood: 'White linework on cyanotype blue, with a drafting grid, hatched walls and condensed capitals.',
  fonts: ['Barlow+Condensed:wght@400;500;600', 'IBM+Plex+Mono:wght@400;500'],
  metrics: { nameSize: 3.0, charW: 0.46, tracking: 0.09, caps: true, numW: 0.6, titleCharW: 0.5 },
  defs: () =>
    `<pattern id="fp-blueprint-hatch" width="1.15" height="1.15" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width=".3" height="1.15" fill="${INK}" opacity=".9"/></pattern>` +
    `<pattern id="fp-blueprint-g5" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M5 0H0V5" fill="none" stroke="#ffffff" stroke-opacity=".085" stroke-width=".13"/></pattern>` +
    `<pattern id="fp-blueprint-g25" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="#ffffff" stroke-opacity=".17" stroke-width=".2"/></pattern>` +
    `<radialGradient id="fp-blueprint-glow" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#2a6fb8" stop-opacity=".55"/><stop offset="1" stop-color="#082a55" stop-opacity=".85"/></radialGradient>`,
  decor: ({ W, H, frame }) => {
    const m = frame.x;
    const c = 3.2;
    const marks = [[m, m], [W - m, m], [m, H - m], [W - m, H - m]]
      .map(([x, y]) => `M${x - c} ${y}h${c * 2}M${x} ${y - c}v${c * 2}`)
      .join('');
    return (
      `<rect width="${W}" height="${H}" fill="url(#fp-blueprint-glow)"/>` +
      `<rect width="${W}" height="${H}" fill="url(#fp-blueprint-g5)"/>` +
      `<rect width="${W}" height="${H}" fill="url(#fp-blueprint-g25)"/>` +
      `<path class="deco" d="${marks}"/>` +
      `<rect class="deco-frame" x="${m - 2.2}" y="${m - 2.2}" width="${W - 2 * m + 4.4}" height="${H - 2 * m + 4.4}"/>`
    );
  },
  css: themeCss('blueprint', {
    paper: BG,
    frame: { stroke: INK, w: 0.55 },
    rooms: { living: 'rgba(160,210,255,.09)', bedroom: 'rgba(160,210,255,.05)', kitchen: 'rgba(160,210,255,.08)', dining: 'rgba(160,210,255,.08)', bath: 'rgba(160,210,255,.13)', hall: 'rgba(160,210,255,.03)', office: 'rgba(160,210,255,.065)', storage: 'rgba(160,210,255,.04)', outdoor: 'rgba(160,210,255,.015)', public: 'rgba(160,210,255,.1)', other: 'rgba(160,210,255,.05)' },
    furn: { fill: 'rgba(255,255,255,.035)', stroke: '#cfe5ff', w: 0.17, dark: 'rgba(255,255,255,.17)', water: 'rgba(143,192,242,.2)' },
    wall: { fill: BG, outline: INK, ow: 0.32, hatch: 'fp-blueprint-hatch' },
    win: { fill: BG, stroke: INK, w: 0.22, glass: SOFT, gw: 0.2 },
    door: { leaf: INK, arc: SOFT, w: 0.2, dash: '' },
    name: { family: COND, weight: 600, caps: true, tracking: 0.09, fill: INK },
    area: { family: MONO, weight: 400, fill: SOFT },
    dims: { family: MONO, weight: 400, fill: SOFT, extra: 'opacity:.8' },
    furnLabel: { family: MONO, weight: 500, fill: INK },
    dim: { stroke: SOFT, w: 0.2 },
    dimText: { family: MONO, weight: 400, fill: SOFT },
    tb: {
      bg: 'rgba(6,36,76,.55)',
      bgStroke: INK,
      bgStrokeW: 0.55,
      line: INK,
      lineW: 0.3,
      kicker: { family: MONO, weight: 500, tracking: 0.22, fill: SOFT },
      title: { family: COND, weight: 600, caps: true, tracking: 0.05, fill: INK },
      sub: { family: MONO, weight: 400, fill: SOFT },
      plan: { family: COND, weight: 500, caps: true, tracking: 0.16, fill: INK },
      key: { family: MONO, weight: 400, tracking: 0.12, fill: SOFT },
      val: { family: MONO, weight: 500, fill: INK },
      big: { family: MONO, weight: 500, fill: INK },
      small: { family: MONO, weight: 400, fill: SOFT },
      disclaimer: { family: MONO, weight: 400, fill: SOFT },
    },
    sb: { a: INK, b: BG, stroke: INK, w: 0.22, text: { family: MONO, weight: 400, fill: INK } },
    north: { ring: INK, w: 0.3, a: INK, b: BG, n: { family: COND, weight: 600, fill: INK } },
    extra: `.theme-blueprint .deco{fill:none;stroke:${INK};stroke-width:.3}\n.theme-blueprint .deco-frame{fill:none;stroke:${INK};stroke-width:.18;stroke-opacity:.55}`,
  }),
};
