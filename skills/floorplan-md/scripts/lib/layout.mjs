// Fit the plan to the sheet: pick the paper turn and the largest standard scale that fits.
// Sizes are in millimetres on the sheet. They grow with the paper (f = short side / 210 mm).

import { PAPERS, DEFAULT_PAPER, sheetSize } from './papers.mjs';
import { scalesFor } from './units.mjs';

export const GEOM = {
  margin: 8, // from the paper edge to the frame
  titleH: 32, // the title block, inside the frame
  pad: 6, // between the frame, the title block and the plan region
  dim: 12, // room for the dimension line and its text on the top and the left
};

/** The sizes of one sheet, and the region where the plan may sit. */
export function sheetGeometry(W, H) {
  const f = Math.min(W, H) / 210;
  const m = GEOM.margin * f;
  const frame = { x: m, y: m, w: W - 2 * m, h: H - 2 * m };
  const tb = { x: m, y: H - m - GEOM.titleH * f, w: W - 2 * m, h: GEOM.titleH * f };
  const pad = GEOM.pad * f;
  const dim = GEOM.dim * f;
  const region = { x: m + pad + dim, y: m + pad + dim, w: W - 2 * m - 2 * pad - dim, h: tb.y - pad - (m + pad + dim) };
  return { W, H, f, frame, tb, region };
}

/** The largest standard scale (smallest denominator) at which every plan fits, or null. */
export function bestScale(model, W, H) {
  const g = sheetGeometry(W, H);
  for (const den of scalesFor(model.units)) if (fits(model, g, den)) return den;
  return null;
}

export function fits(model, g, den) {
  const k = 1000 / den;
  return model.plans.every((p) => p.bounds.w * k <= g.region.w + 1e-6 && p.bounds.h * k <= g.region.h + 1e-6);
}

/**
 * Choose paper, turn and scale. Returns { paperId, orientation, W, H, den, fits, best }.
 * `best` is the largest scale that fits (null when none does); `fits` says whether the chosen scale fits.
 */
export function chooseSheet(model, overrides = {}) {
  const paperId = overrides.paper || model.paper || DEFAULT_PAPER;
  if (!PAPERS[paperId]) throw new Error(`unknown paper "${paperId}"; use one of: ${Object.keys(PAPERS).join(', ')}`);
  const want = overrides.orientation || model.orientation || 'auto';
  const wantScale = overrides.scale ?? model.scale;
  const turns = want === 'auto' ? ['landscape', 'portrait'] : [want];
  const wide = Math.max(...model.plans.map((p) => p.bounds.w)) >= Math.max(...model.plans.map((p) => p.bounds.h));
  const tries = turns.map((orientation) => {
    const { w, h } = sheetSize(paperId, orientation);
    const best = bestScale(model, w, h);
    const g = sheetGeometry(w, h);
    const ok = wantScale ? fits(model, g, wantScale) : best !== null;
    return { orientation, W: w, H: h, best, ok };
  });
  // Prefer a turn where the wanted (or best) scale fits; then the bigger scale; then the plan's own shape.
  tries.sort((a, b) => {
    if (a.ok !== b.ok) return a.ok ? -1 : 1;
    const da = a.best ?? Infinity;
    const db = b.best ?? Infinity;
    if (!wantScale && da !== db) return da - db;
    const pa = (a.orientation === 'landscape') === wide;
    const pb = (b.orientation === 'landscape') === wide;
    if (pa !== pb) return pa ? -1 : 1;
    return 0;
  });
  const t = tries[0];
  const den = wantScale || t.best || scalesFor(model.units).at(-1);
  return { paperId, orientation: t.orientation, W: t.W, H: t.H, den, fits: t.ok, best: t.best };
}
