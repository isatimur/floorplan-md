// Nordic: a warm Scandinavian plan. Oak and birch floors, sage bedrooms, pine-green
// walls, a mustard accent, rounded type and a soft serif title on a floating card.

import { themeCss } from './kit.mjs';

const PINE = '#2e4038';
const MUSTARD = '#cf9a2b';
const MUSTARD_INK = '#a97510';
const CARD = '#fbf9f3';
const SOFT = '#6a7468';
const ROUND = '"Nunito","Nunito Sans","Helvetica Neue",Arial,"Noto Sans Arabic","Noto Sans JP",sans-serif';
const SERIF = '"Fraunces","Young Serif",Georgia,"Noto Naskh Arabic","Noto Serif JP",serif';

export default {
  id: 'nordic',
  label: 'Warm Scandinavian',
  mood: 'Oak and birch floors, sage bedrooms, pine walls and a mustard accent, in rounded type.',
  fonts: ['Nunito:wght@400;600;700;800', 'Fraunces:opsz,wght@9..144,500;9..144,600'],
  metrics: { nameSize: 3.0, charW: 0.6, tracking: 0, caps: false, numW: 0.58, titleCharW: 0.56 },
  decor: ({ frame, region }) => `<circle class="deco" cx="${frame.x + frame.w - 7}" cy="${frame.y + 7}" r="1.6"/><circle class="deco-b" cx="${frame.x + frame.w - 12}" cy="${frame.y + 7}" r="1.6"/>`,
  css: themeCss('nordic', {
    paper: '#f5f2ea',
    frame: { stroke: PINE, w: 0.4, extra: 'rx:3px;ry:3px' },
    rooms: { living: '#ebdcc0', bedroom: '#dde5d7', kitchen: '#f0e5ca', dining: '#ebdcc0', bath: '#d4e1e5', hall: '#e8e2d4', office: '#e0e6d6', storage: '#e3e0d6', outdoor: '#cbdbbf', public: '#eddfc3', other: '#ebe6da' },
    furn: { fill: CARD, stroke: '#788177', w: 0.2, dark: '#c6d0c1', water: '#c9dce2' },
    wall: { fill: PINE, outline: PINE, ow: 0.1 },
    win: { fill: CARD, stroke: PINE, w: 0.22, glass: '#5b8ca1', gw: 0.22 },
    door: { leaf: PINE, arc: '#8b9388', w: 0.2, dash: '1 .7' },
    name: { family: ROUND, weight: 800, fill: PINE },
    area: { family: ROUND, weight: 600, fill: SOFT },
    dims: { family: ROUND, weight: 400, fill: '#8b9388' },
    furnLabel: { family: ROUND, weight: 800, fill: PINE },
    dim: { stroke: MUSTARD, w: 0.22 },
    dimText: { family: ROUND, weight: 700, fill: MUSTARD_INK },
    tb: {
      bg: CARD,
      bgStroke: PINE,
      bgStrokeW: 0.3,
      extra: 'rx:3px;ry:3px',
      line: 'rgba(46,64,56,.28)',
      lineW: 0.25,
      kicker: { family: ROUND, weight: 800, caps: true, tracking: 0.22, fill: MUSTARD_INK },
      title: { family: SERIF, weight: 600, fill: PINE },
      sub: { family: ROUND, weight: 600, fill: SOFT },
      plan: { family: ROUND, weight: 800, fill: PINE },
      key: { family: ROUND, weight: 700, caps: true, tracking: 0.14, fill: '#8b9388' },
      val: { family: ROUND, weight: 700, fill: PINE },
      big: { family: SERIF, weight: 600, fill: PINE },
      small: { family: ROUND, weight: 600, fill: SOFT },
      disclaimer: { family: ROUND, weight: 600, fill: '#8b9388' },
    },
    sb: { a: PINE, b: CARD, stroke: PINE, w: 0.22, text: { family: ROUND, weight: 700, fill: PINE } },
    north: { ring: PINE, w: 0.3, a: PINE, b: MUSTARD, n: { family: ROUND, weight: 800, fill: PINE } },
    extra: `.theme-nordic .deco{fill:${MUSTARD}}\n.theme-nordic .deco-b{fill:${PINE}}`,
  }),
};
