// Color parsing, conversion and WCAG contrast. Zero dependencies.
// A color is { r, g, b, a } with r/g/b in 0..255 and a in 0..1.

const NAMED = {
  black: '#000000', white: '#ffffff', gray: '#808080', grey: '#808080', silver: '#c0c0c0',
  red: '#ff0000', maroon: '#800000', orange: '#ffa500', yellow: '#ffff00', olive: '#808000',
  lime: '#00ff00', green: '#008000', teal: '#008080', aqua: '#00ffff', cyan: '#00ffff',
  blue: '#0000ff', navy: '#000080', fuchsia: '#ff00ff', magenta: '#ff00ff', purple: '#800080',
  indigo: '#4b0082', violet: '#ee82ee', blueviolet: '#8a2be2', darkviolet: '#9400d3',
  darkorchid: '#9932cc', mediumpurple: '#9370db', mediumslateblue: '#7b68ee', slateblue: '#6a5acd',
  darkslateblue: '#483d8b', rebeccapurple: '#663399', orchid: '#da70d6', plum: '#dda0dd',
  lavender: '#e6e6fa', thistle: '#d8bfd8', whitesmoke: '#f5f5f5', gainsboro: '#dcdcdc',
  lightgray: '#d3d3d3', lightgrey: '#d3d3d3', darkgray: '#a9a9a9', darkgrey: '#a9a9a9',
  dimgray: '#696969', dimgrey: '#696969', beige: '#f5f5dc', ivory: '#fffff0', linen: '#faf0e6',
  snow: '#fffafa', tomato: '#ff6347', coral: '#ff7f50', gold: '#ffd700', crimson: '#dc143c',
};

const NAMED_ALT = Object.keys(NAMED).sort((a, b) => b.length - a.length).join('|');
// Finds color tokens inside a CSS value or a string of code.
export const COLOR_TOKEN_RE = new RegExp(
  `#[0-9a-fA-F]{3,8}\\b|\\b(?:rgba?|hsla?|oklch)\\([^)]{0,120}\\)|\\b(?:${NAMED_ALT}|transparent)\\b`,
  'gi',
);

const clamp01 = (x) => Math.min(1, Math.max(0, x));

function parseHex(hex) {
  let h = hex.slice(1);
  if (![3, 4, 6, 8].includes(h.length)) return null;
  if (h.length <= 4) h = [...h].map((c) => c + c).join('');
  const n = (i) => Number.parseInt(h.slice(i, i + 2), 16);
  return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
}

// Splits "a, b, c" or "a b c / d" into numeric-ish parts.
function splitArgs(inner) {
  const [main, slashAlpha] = inner.split('/');
  const parts = main.split(/[\s,]+/).filter(Boolean);
  if (slashAlpha !== undefined) parts.push(slashAlpha.trim());
  return parts;
}

function parseNumber(part, percentScale) {
  if (part === undefined || part === 'none') return 0;
  const n = Number.parseFloat(part);
  if (!Number.isFinite(n)) return null;
  return part.trim().endsWith('%') ? (n / 100) * percentScale : n;
}

function parseAlpha(part) {
  if (part === undefined) return 1;
  const a = parseNumber(part, 1);
  return a === null ? 1 : clamp01(a);
}

function parseRgb(inner) {
  const p = splitArgs(inner);
  if (p.length < 3) return null;
  const [r, g, b] = p.slice(0, 3).map((x) => parseNumber(x, 255));
  if ([r, g, b].some((x) => x === null)) return null;
  return { r, g, b, a: parseAlpha(p[3]) };
}

export function hslToRgb(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return { r: f(0) * 255, g: f(8) * 255, b: f(4) * 255 };
}

function parseHsl(inner) {
  const p = splitArgs(inner);
  if (p.length < 3) return null;
  const h = Number.parseFloat(p[0]);
  const s = parseNumber(p[1], 1);
  const l = parseNumber(p[2], 1);
  if (!Number.isFinite(h) || s === null || l === null) return null;
  return { ...hslToRgb(((h % 360) + 360) % 360, clamp01(s), clamp01(l)), a: parseAlpha(p[3]) };
}

const gammaEncode = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);

// OKLCH (L in 0..1) to sRGB, clipped to the gamut.
export function oklchToRgb(L, C, H) {
  const hr = (H * Math.PI) / 180;
  const a = C * Math.cos(hr);
  const b = C * Math.sin(hr);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bl = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  const to255 = (x) => clamp01(gammaEncode(clamp01(x))) * 255;
  return { r: to255(r), g: to255(g), b: to255(bl) };
}

function parseOklch(inner) {
  const p = splitArgs(inner);
  if (p.length < 3) return null;
  const L = parseNumber(p[0], 1);
  const C = parseNumber(p[1], 0.4);
  const H = p[2] === 'none' ? 0 : Number.parseFloat(p[2]);
  if (L === null || C === null || !Number.isFinite(H)) return null;
  return { ...oklchToRgb(L > 1 ? L / 100 : L, C, H), a: parseAlpha(p[3]) };
}

// Parses one CSS color token. Returns null for anything it cannot resolve.
export function parseColor(token) {
  if (!token) return null;
  const t = token.trim().toLowerCase();
  if (t === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  if (t.startsWith('#')) return parseHex(t);
  if (NAMED[t]) return parseHex(NAMED[t]);
  const fn = t.match(/^(rgba?|hsla?|oklch)\((.*)\)$/);
  if (!fn) return null;
  if (fn[2].includes('var(')) return null;
  if (fn[1].startsWith('rgb')) return parseRgb(fn[2]);
  if (fn[1].startsWith('hsl')) return parseHsl(fn[2]);
  return parseOklch(fn[2]);
}

// All parseable colors inside a string, in order.
export function findColors(text) {
  const out = [];
  for (const m of String(text).matchAll(COLOR_TOKEN_RE)) {
    const c = parseColor(m[0]);
    if (c) out.push({ token: m[0], color: c });
  }
  return out;
}

export function rgbToHsl({ r, g, b }) {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === R) h = (G - B) / d + (G < B ? 6 : 0);
  else if (max === G) h = (B - R) / d + 2;
  else h = (R - G) / d + 4;
  return { h: h * 60, s, l };
}

// The indigo-violet-purple band that default AI palettes lean on (Tailwind indigo-500 is ~239deg,
// violet-500 ~258deg, purple-500 ~271deg, fuchsia-500 ~292deg).
export function isPurpleish(color) {
  if (!color || color.a < 0.15) return false;
  const { h, s, l } = rgbToHsl(color);
  return h >= 232 && h <= 300 && s >= 0.35 && l >= 0.18 && l <= 0.88;
}

export function isSaturated(color, minSat = 0.4) {
  if (!color) return false;
  const { s, l } = rgbToHsl(color);
  return s >= minSat && l > 0.12 && l < 0.92;
}

export function isGrayish(color) {
  return Boolean(color) && rgbToHsl(color).s < 0.18;
}

// Composites a (possibly translucent) color over an opaque background.
export function blend(fg, bg) {
  const a = fg.a ?? 1;
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  };
}

function channel(v) {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function luminance({ r, g, b }) {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

// WCAG 2.x contrast ratio. Translucent colors are composited first (bg over white).
export function contrastRatio(fg, bg) {
  const WHITE = { r: 255, g: 255, b: 255, a: 1 };
  const solidBg = blend(bg, WHITE);
  const solidFg = blend(fg, solidBg);
  const L1 = luminance(solidFg);
  const L2 = luminance(solidBg);
  return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
}

export function toHex({ r, g, b }) {
  const h = (x) => Math.round(x).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}
