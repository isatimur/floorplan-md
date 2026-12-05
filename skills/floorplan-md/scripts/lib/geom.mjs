// Plain 2D geometry for floor plans. Lengths are in metres, x runs right and y runs down the page.
// A polygon is a list of [x, y] points. The engine turns every room polygon so its signed
// area is positive; then the inside of the room lies on the left of each edge.

export const EPS = 1e-6;

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
export const mul = (a, k) => [a[0] * k, a[1] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
export const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
export const len = (a) => Math.hypot(a[0], a[1]);
export const unit = (a) => {
  const l = len(a);
  return l < EPS ? [0, 0] : [a[0] / l, a[1] / l];
};
/** The left-hand normal of a direction. */
export const leftOf = (d) => [-d[1], d[0]];

/** Signed area by the shoelace formula. Positive when the inside lies left of each edge. */
export function signedArea(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

export function bounds(pts) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

/** Distance from point p to segment a-b, with the position along the segment in metres. */
export function distToSegment(p, a, b) {
  const ab = sub(b, a);
  const L = len(ab);
  if (L < EPS) return { dist: len(sub(p, a)), t: 0, point: a };
  const d = [ab[0] / L, ab[1] / L];
  const t = Math.max(0, Math.min(L, dot(sub(p, a), d)));
  const point = add(a, mul(d, t));
  return { dist: len(sub(p, point)), t, point };
}

/** True when p is inside the polygon, or on its edge. */
export function insideOrOn(p, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (distToSegment(p, pts[j], pts[i]).dist < 1e-9) return true;
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Distance from p to the polygon outline. */
export function distToOutline(p, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) best = Math.min(best, distToSegment(p, pts[i], pts[(i + 1) % pts.length]).dist);
  return best;
}

/** True when p is inside the polygon by more than `margin`. */
export function strictlyInside(p, pts, margin = 0) {
  return insideOrOn(p, pts) && distToOutline(p, pts) > margin;
}

/** True when segments a-b and c-d cross at a point inside both (not at an end, not collinear). */
export function properCross(a, b, c, d, eps = 1e-9) {
  const r = sub(b, a);
  const s = sub(d, c);
  const den = cross(r, s);
  if (Math.abs(den) < eps) return false;
  const t = cross(sub(c, a), s) / den;
  const u = cross(sub(c, a), r) / den;
  return t > 1e-7 && t < 1 - 1e-7 && u > 1e-7 && u < 1 - 1e-7;
}

/** True when the outline crosses itself. */
export function selfIntersects(pts) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      if (properCross(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n])) return true;
    }
  }
  return false;
}

/** The polygon moved inward by `dist` (mitred corners). Needs a positive signed area. */
export function inset(pts, dist) {
  const n = pts.length;
  const lines = pts.map((p, i) => {
    const q = pts[(i + 1) % n];
    const d = unit(sub(q, p));
    const nl = leftOf(d);
    return { p: add(p, mul(nl, Array.isArray(dist) ? dist[i] : dist)), d };
  });
  return pts.map((_, i) => {
    const a = lines[(i + n - 1) % n];
    const b = lines[i];
    const den = cross(a.d, b.d);
    if (Math.abs(den) < 1e-9) return b.p;
    const t = cross(sub(b.p, a.p), b.d) / den;
    return add(a.p, mul(a.d, t));
  });
}

/** Area centre of mass. */
export function centroid(pts) {
  const A = signedArea(pts);
  if (Math.abs(A) < EPS) return [bounds(pts).minX, bounds(pts).minY];
  let cx = 0, cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    const f = x1 * y2 - x2 * y1;
    cx += (x1 + x2) * f;
    cy += (y1 + y2) * f;
  }
  return [cx / (6 * A), cy / (6 * A)];
}

/** The length of the horizontal chord of the polygon that contains x at height y. */
export function chordAt(pts, x, y) {
  const xs = [];
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    if (y1 > y !== y2 > y) xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
  }
  xs.sort((a, b) => a - b);
  for (let i = 0; i + 1 < xs.length; i += 2) if (x >= xs[i] - 1e-9 && x <= xs[i + 1] + 1e-9) return { left: xs[i], right: xs[i + 1] };
  return { left: x, right: x };
}

/** A point well inside the polygon: the centroid, or a nearby point when the centroid falls outside. */
export function labelPoint(pts) {
  const c = centroid(pts);
  if (strictlyInside(c, pts, 0.05)) return c;
  const b = bounds(pts);
  let best = null;
  let bestD = -1;
  for (let i = 1; i < 12; i++) {
    for (let j = 1; j < 12; j++) {
      const p = [b.minX + (b.w * i) / 12, b.minY + (b.h * j) / 12];
      if (!insideOrOn(p, pts)) continue;
      const d = distToOutline(p, pts);
      if (d > bestD) {
        bestD = d;
        best = p;
      }
    }
  }
  return best || c;
}

/** True when two room outlines share floor space (touching edges is fine). */
export function polygonsOverlap(A, B, probe = 0.02) {
  const a = bounds(A);
  const b = bounds(B);
  if (a.maxX <= b.minX + probe || b.maxX <= a.minX + probe || a.maxY <= b.minY + probe || b.maxY <= a.minY + probe) return false;
  for (let i = 0; i < A.length; i++) {
    for (let j = 0; j < B.length; j++) {
      if (properCross(A[i], A[(i + 1) % A.length], B[j], B[(j + 1) % B.length])) return true;
    }
  }
  const probes = (P, Q) => {
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      const q = P[(i + 1) % P.length];
      const mid = mul(add(p, q), 0.5);
      const inward = add(mid, mul(leftOf(unit(sub(q, p))), probe));
      if (strictlyInside(inward, Q, probe / 4) && strictlyInside(inward, P, probe / 4)) return true;
    }
    return false;
  };
  return probes(A, B) || probes(B, A);
}

/** The shared floor area of two outlines, estimated on a grid. Exact for rectangles. */
export function overlapArea(A, B, n = 80) {
  const a = bounds(A);
  const b = bounds(B);
  const x0 = Math.max(a.minX, b.minX), x1 = Math.min(a.maxX, b.maxX);
  const y0 = Math.max(a.minY, b.minY), y1 = Math.min(a.maxY, b.maxY);
  if (x1 <= x0 || y1 <= y0) return 0;
  const cw = (x1 - x0) / n, ch = (y1 - y0) / n;
  let count = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const p = [x0 + (i + 0.5) * cw, y0 + (j + 0.5) * ch];
      if (insideOrOn(p, A) && insideOrOn(p, B)) count++;
    }
  }
  return count * cw * ch;
}

/** Intervals along a line: [[a, b], ...]. Merge overlaps. */
export function unionIntervals(list, eps = 1e-6) {
  const sorted = list.filter(([a, b]) => b - a > eps).sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const [a, b] of sorted) {
    if (out.length && a <= out[out.length - 1][1] + eps) out[out.length - 1][1] = Math.max(out[out.length - 1][1], b);
    else out.push([a, b]);
  }
  return out;
}

/** The parts of `base` that are not covered by `remove`. */
export function subtractIntervals(base, remove, eps = 1e-6) {
  let out = unionIntervals(base, eps);
  for (const [ra, rb] of unionIntervals(remove, eps)) {
    const next = [];
    for (const [a, b] of out) {
      if (rb <= a || ra >= b) next.push([a, b]);
      else {
        if (ra > a) next.push([a, ra]);
        if (rb < b) next.push([rb, b]);
      }
    }
    out = next.filter(([a, b]) => b - a > eps);
  }
  return out;
}

/** The parts of `base` covered by `cover`. */
export function intersectIntervals(base, cover, eps = 1e-6) {
  const out = [];
  for (const [a, b] of unionIntervals(base, eps)) {
    for (const [c, d] of unionIntervals(cover, eps)) {
      const lo = Math.max(a, c);
      const hi = Math.min(b, d);
      if (hi - lo > eps) out.push([lo, hi]);
    }
  }
  return unionIntervals(out, eps);
}
