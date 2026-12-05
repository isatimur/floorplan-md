// Validate a floor plan document. The checks live in model.mjs, which reads the document
// and builds the plan in one pass. This file adds the sheet checks: does the plan fit the paper
// at the scale the file asks for? test/engine.test.mjs keeps schema/floorplan-md.schema.json in step.

import { compile, LIMITS, KINDS, TOP_FIELDS, ROOM_FIELDS, DOOR_FIELDS, WINDOW_FIELDS, FURNITURE_FIELDS, DOOR_TYPES, MAX } from './model.mjs';
import { chooseSheet } from './layout.mjs';
import { PAPERS, PAPER_IDS } from './papers.mjs';
import { scaleLabel } from './units.mjs';

export { LIMITS, KINDS, TOP_FIELDS, ROOM_FIELDS, DOOR_FIELDS, WINDOW_FIELDS, FURNITURE_FIELDS, DOOR_TYPES, MAX };
export const REQUIRED = ['title'];

/** Check a document. Returns { errors, warnings, model }; errors block rendering. */
export function validate(doc, overrides = {}) {
  const { errors, warnings, model } = compile(doc);
  if (!errors.length && model) {
    const sheet = chooseSheet(model, overrides);
    if (!sheet.fits) {
      const paper = PAPERS[sheet.paperId].label;
      if (model.scale || overrides.scale) {
        const asked = overrides.scale || model.scale;
        const hint = sheet.best
          ? `The largest scale that fits ${paper} is ${scaleLabel(sheet.best, model.units)}. Set "scale: auto", or use a bigger paper`
          : `Use a bigger paper (${PAPER_IDS.filter((p) => PAPERS[p].h > PAPERS[sheet.paperId].h).join(' or ') || 'a3'})`;
        errors.push(`the plan does not fit ${paper} at ${scaleLabel(asked, model.units)}. ${hint}.`);
      } else {
        errors.push(`the plan is too large for ${paper} even at the smallest scale. Use a bigger paper such as a3, or check the numbers: are they in ${model.units === 'ft' ? 'feet' : 'metres'}?`);
      }
    }
  }
  return { errors, warnings, model };
}
