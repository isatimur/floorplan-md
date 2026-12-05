// Text helpers: HTML escaping, text direction, and a width guess for fitting labels.
// Every piece of user text goes through esc() before it reaches the page.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escape a value for HTML text and attribute positions. */
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
}

const RTL_CHAR = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Adlam}]/u;
const LETTER = /\p{L}/u;

/** Direction of the first strong letter: 'rtl', 'ltr', or 'auto' when there is none. */
export function textDir(text) {
  for (const ch of String(text ?? '')) {
    if (RTL_CHAR.test(ch)) return 'rtl';
    if (LETTER.test(ch)) return 'ltr';
  }
  return 'auto';
}

const RTL_LANGS = new Set(['ar', 'he', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv', 'ckb']);

/** Page direction for a BCP 47 language tag. */
export function langDir(lang) {
  return RTL_LANGS.has(String(lang ?? '').toLowerCase().split('-')[0]) ? 'rtl' : 'ltr';
}

/** Length in characters (code points), the way JSON Schema maxLength counts. */
export function charCount(text) {
  return [...String(text ?? '')].length;
}

const WIDE = /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹯＀-｠￠-￦]/u;

/** A rough text width in millimetres. `charW` is the average glyph width in em. Wide scripts count double. */
export function textWidth(text, size, charW = 0.56) {
  let em = 0;
  for (const ch of String(text ?? '')) {
    if (WIDE.test(ch)) em += 1;
    else if (ch === ' ') em += charW * 0.55;
    else if (/[A-ZÀ-ÖØ-Þ]/.test(ch)) em += charW * 1.12;
    else if (/[il.,'|!:;]/.test(ch)) em += charW * 0.5;
    else em += charW;
  }
  return em * size;
}

/** Split text on spaces into at most `lines` lines of about equal length. */
export function wrapText(text, lines) {
  const words = String(text).split(/\s+/).filter(Boolean);
  if (lines <= 1 || words.length <= 1) return [String(text)];
  const total = words.join(' ').length;
  const out = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && out.length < lines - 1 && next.length > total / lines + 1) {
      out.push(cur);
      cur = w;
    } else cur = next;
  }
  out.push(cur);
  return out;
}
