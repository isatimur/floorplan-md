// Paper sizes in millimetres, portrait. A plan sheet turns to landscape when that fits the plan better.

export const PAPERS = {
  a4: { w: 210, h: 297, label: 'A4' },
  a3: { w: 297, h: 420, label: 'A3' },
  letter: { w: 215.9, h: 279.4, label: 'US Letter' },
};
export const PAPER_IDS = Object.keys(PAPERS);
export const DEFAULT_PAPER = 'a4';
export const ORIENTATIONS = ['auto', 'landscape', 'portrait'];

/** The sheet size in mm for a paper and an orientation ('landscape' or 'portrait'). */
export function sheetSize(paperId, orientation) {
  const p = PAPERS[paperId];
  return orientation === 'landscape' ? { w: p.h, h: p.w } : { w: p.w, h: p.h };
}
