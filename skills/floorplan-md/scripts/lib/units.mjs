// Units, standard scales, and number formats. Plans are stored in metres inside the engine;
// a file in feet is converted on the way in and shown in feet and inches on the way out.

export const UNITS = ['m', 'ft'];
export const M_PER_FT = 0.3048;
export const SQFT_PER_SQM = 10.7639104167;

// Scale denominators. Metric files use the metric list, feet files use the imperial list.
export const METRIC_SCALES = [20, 25, 50, 75, 100, 125, 150, 200, 250, 500];
export const IMPERIAL_SCALES = [16, 24, 32, 48, 96, 192];
export const ALL_SCALES = [...new Set([...METRIC_SCALES, ...IMPERIAL_SCALES])].sort((a, b) => a - b);
const IMPERIAL_NAMES = { 16: '3/4″ = 1′-0″', 24: '1/2″ = 1′-0″', 32: '3/8″ = 1′-0″', 48: '1/4″ = 1′-0″', 96: '1/8″ = 1′-0″', 192: '1/16″ = 1′-0″' };

export const scalesFor = (units) => (units === 'ft' ? IMPERIAL_SCALES : METRIC_SCALES);

/** The scale as the sheet states it: "1:100", or "1/4″ = 1′-0″ (1:48)" for feet. */
export function scaleLabel(den, units) {
  return units === 'ft' ? `${IMPERIAL_NAMES[den]} (1:${den})` : `1:${den}`;
}

export const toMetres = (value, units) => (units === 'ft' ? value * M_PER_FT : value);

/** A length for display: 4.20 m, or 13′ 9″ in feet. */
export function fmtLength(m, units) {
  if (units === 'ft') {
    const total = Math.round(m / 0.0254);
    const ft = Math.floor(total / 12);
    const inch = total % 12;
    return inch ? `${ft}′ ${inch}″` : `${ft}′`;
  }
  return `${m.toFixed(2)} m`;
}

/** A length with no unit mark, for a room's "width × depth" line. */
export function fmtShort(m, units) {
  if (units === 'ft') {
    const total = Math.round(m / 0.0254);
    const ft = Math.floor(total / 12);
    const inch = total % 12;
    return inch ? `${ft}′${inch}″` : `${ft}′`;
  }
  return m.toFixed(2).replace(/0$/, '').replace(/\.$/, '');
}

/** An area for display: 17.1 m², or 184 ft². */
export function fmtArea(m2, units) {
  return units === 'ft' ? `${Math.round(m2 * SQFT_PER_SQM)} ft²` : `${m2.toFixed(1)} m²`;
}

/** The length in the file's own units, for error messages. */
export const inUnits = (m, units) => {
  const v = units === 'ft' ? m / M_PER_FT : m;
  return `${Math.round(v * 100) / 100} ${units}`;
};
