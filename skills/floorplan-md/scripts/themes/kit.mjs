// Shared builder for theme CSS. A theme gives colours, fonts and line weights;
// this turns them into the rules for every part of a sheet. Every rule starts with
// .theme-<id>, so themes never leak into each other when a page holds several.
//
// Parts of a sheet: paper, frame, rooms (.room .k-<kind>), furniture (.f .fl .fd .fw .rug),
// walls (.wall-o outline, .wall fill, .wall-h hatch), openings (.win .win-glass .door-leaf .door-arc),
// room labels (.name .area .dims), dimensions (.dim .dim-text), the title block (.tb-*),
// the scale bar (.sb-*) and the north arrow (.north-*).

const font = (o) => {
  if (!o) return '';
  const parts = [];
  if (o.family) parts.push(`font-family:${o.family}`);
  if (o.weight) parts.push(`font-weight:${o.weight}`);
  if (o.style) parts.push(`font-style:${o.style}`);
  if (o.caps) parts.push('text-transform:uppercase');
  if (o.tracking !== undefined) parts.push(`letter-spacing:${o.tracking}em`);
  if (o.fill) parts.push(`fill:${o.fill}`);
  if (o.extra) parts.push(o.extra);
  return parts.join(';');
};

/** Build the CSS for a theme from its tokens. */
export function themeCss(id, o) {
  const s = `.theme-${id}`;
  const f = o.furn;
  const rooms = Object.entries(o.rooms)
    .map(([kind, fill]) => `${s} .k-${kind}{fill:${fill}}`)
    .join('\n');
  const rule = (sel, body) => `${s} ${sel}{${body}}`;
  return [
    rule('.paper', `fill:${o.paper}`),
    rule('.frame', `fill:${o.frame.fill || 'none'};stroke:${o.frame.stroke};stroke-width:${o.frame.w}${o.frame.extra ? ';' + o.frame.extra : ''}`),
    rule('.room', `stroke:${o.roomLine || 'none'};stroke-width:${o.roomLineW || 0}`),
    rooms,
    rule('.f', `fill:${f.fill};stroke:${f.stroke};stroke-width:${f.w};stroke-linejoin:round;stroke-linecap:round`),
    rule('.fl', `fill:none;stroke:${f.stroke};stroke-width:${(f.w * 0.8).toFixed(3)};stroke-linejoin:round;stroke-linecap:round`),
    rule('.fd', `fill:${f.dark};stroke:${f.stroke};stroke-width:${(f.w * 0.8).toFixed(3)};stroke-linejoin:round;stroke-linecap:round`),
    rule('.fw', `fill:${f.water};stroke:${f.stroke};stroke-width:${(f.w * 0.7).toFixed(3)};stroke-linejoin:round;stroke-linecap:round`),
    rule('.rug', `fill:none;stroke:${f.stroke};stroke-width:${(f.w * 0.7).toFixed(3)};stroke-dasharray:.7 .9;stroke-linecap:round`),
    rule('.flabel', font(o.furnLabel || o.dims)),
    rule('.wall-o', `fill:${o.wall.fill};stroke:${o.wall.outline};stroke-width:${o.wall.ow * 2};stroke-linejoin:miter;stroke-miterlimit:4`),
    rule('.wall', `fill:${o.wall.fill};stroke:none`),
    o.wall.hatch ? rule('.wall-h', `fill:url(#${o.wall.hatch});stroke:none`) : '',
    rule('.win', `fill:${o.win.fill};stroke:${o.win.stroke};stroke-width:${o.win.w}`),
    rule('.win-glass', `fill:none;stroke:${o.win.glass};stroke-width:${o.win.gw}`),
    rule('.door-leaf', `fill:${o.door.leaf};stroke:${o.door.leafStroke || 'none'};stroke-width:.1`),
    rule('.door-arc', `fill:none;stroke:${o.door.arc};stroke-width:${o.door.w};stroke-linecap:round${o.door.dash ? `;stroke-dasharray:${o.door.dash}` : ''}`),
    rule('.name', font(o.name)),
    rule('.area', font(o.area)),
    rule('.dims', font(o.dims)),
    rule('.dim', `fill:none;stroke:${o.dim.stroke};stroke-width:${o.dim.w};stroke-linecap:round`),
    rule('.dim-text', font(o.dimText)),
    rule('.tb-bg', `fill:${o.tb.bg};stroke:${o.tb.bgStroke || 'none'};stroke-width:${o.tb.bgStrokeW || 0}${o.tb.extra ? ';' + o.tb.extra : ''}`),
    rule('.tb-line', `fill:none;stroke:${o.tb.line};stroke-width:${o.tb.lineW}`),
    rule('.tb-kicker', font(o.tb.kicker)),
    rule('.tb-title', font(o.tb.title)),
    rule('.tb-sub', font(o.tb.sub)),
    rule('.tb-plan', font(o.tb.plan)),
    rule('.tb-key', font(o.tb.key)),
    rule('.tb-val', font(o.tb.val)),
    rule('.tb-big', font(o.tb.big)),
    rule('.tb-small', font(o.tb.small)),
    rule('.disclaimer', font(o.tb.disclaimer)),
    rule('.sb-a', `fill:${o.sb.a};stroke:${o.sb.stroke};stroke-width:${o.sb.w}`),
    rule('.sb-b', `fill:${o.sb.b};stroke:${o.sb.stroke};stroke-width:${o.sb.w}`),
    rule('.sb-text', font(o.sb.text)),
    rule('.north-ring', `fill:none;stroke:${o.north.ring};stroke-width:${o.north.w}`),
    rule('.north-a', `fill:${o.north.a};stroke:${o.north.ring};stroke-width:${o.north.w * 0.8}`),
    rule('.north-b', `fill:${o.north.b};stroke:${o.north.ring};stroke-width:${o.north.w * 0.8}`),
    rule('.north-n', font(o.north.n)),
    o.rough ? rule('.rough', `filter:url(#${o.rough})`) : '',
    o.extra || '',
  ]
    .filter(Boolean)
    .join('\n');
}
