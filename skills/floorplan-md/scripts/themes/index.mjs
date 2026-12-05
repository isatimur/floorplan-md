// Theme registry. To add a theme: copy a theme file, give it a new id, import it here,
// and add the id to the "theme" enum in both schema files. A theme gives:
//   id, label, mood, fonts (Google Fonts families), metrics (type sizes for label fitting),
//   css (every rule scoped to .theme-<id>), and optionally defs() and decor() for SVG extras.

import blueprint from './blueprint.mjs';
import estate from './estate.mjs';
import sketch from './sketch.mjs';
import mono from './mono.mjs';
import nordic from './nordic.mjs';

export const THEMES = Object.fromEntries([blueprint, estate, sketch, mono, nordic].map((t) => [t.id, t]));
export const THEME_IDS = Object.keys(THEMES);
export const DEFAULT_THEME = 'estate';
