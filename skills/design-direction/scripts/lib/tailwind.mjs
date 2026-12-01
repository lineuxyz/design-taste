// Resolves Tailwind color utility classes (v3 and v4 names) to colors.
import { TAILWIND_OKLCH } from './tailwind-palette.mjs';
import { oklchToRgb, parseColor } from './color.mjs';

const SPECIAL = {
  white: { r: 255, g: 255, b: 255, a: 1 },
  black: { r: 0, g: 0, b: 0, a: 1 },
  transparent: { r: 0, g: 0, b: 0, a: 0 },
};

const GRAY_FAMILIES = new Set(['slate', 'gray', 'zinc', 'neutral', 'stone', 'mauve', 'olive', 'mist', 'taupe']);

// "gray-400" or "white", with an optional "/50" or "/[0.5]" opacity suffix.
export function tailwindColor(name) {
  const m = String(name).match(/^(?:\[([^\]]+)\]|([a-z]+)(?:-(\d{2,3}))?)(?:\/(\[?[\d.]+%?\]?))?$/);
  if (!m) return null;
  let color = null;
  if (m[1]) color = parseColor(m[1].replace(/_/g, ' '));
  else if (!m[3]) color = SPECIAL[m[2]] ? { ...SPECIAL[m[2]] } : null;
  else {
    const v = TAILWIND_OKLCH[m[2]]?.[m[3]];
    if (v) color = { ...oklchToRgb(v[0] / 100, v[1], v[2]), a: 1 };
  }
  if (!color) return null;
  if (m[4]) {
    const raw = m[4].replace(/[[\]%]/g, '');
    const n = Number.parseFloat(raw);
    if (Number.isFinite(n)) color.a = n > 1 ? n / 100 : n;
  }
  return color;
}

export function isTailwindGrayFamily(name) {
  return GRAY_FAMILIES.has(String(name).split('-')[0]);
}

// Strips variant prefixes: "md:hover:bg-white" -> { variants: ["md","hover"], base: "bg-white" }.
export function splitVariants(cls) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const ch of cls) {
    if (ch === '[') depth++;
    if (ch === ']') depth--;
    if (ch === ':' && depth === 0) {
      parts.push(current);
      current = '';
    } else current += ch;
  }
  return { variants: parts, base: current.replace(/^!/, '') };
}

// Returns the resolved text and background colors of a class list, ignoring
// state and dark variants (we only judge the default, light-mode state).
export function textAndBackground(classes) {
  let text = null;
  let bg = null;
  let textToken = null;
  let bgToken = null;
  for (const cls of classes) {
    const { variants, base } = splitVariants(cls);
    if (variants.some((v) => v !== 'sm' && v !== 'md' && v !== 'lg' && v !== 'xl' && v !== '2xl')) continue;
    const t = base.match(/^text-(.+)$/);
    const b = base.match(/^bg-(.+)$/);
    if (t) {
      const c = tailwindColor(t[1]);
      if (c) { text = c; textToken = base; }
    } else if (b) {
      const c = tailwindColor(b[1]);
      if (c) { bg = c; bgToken = base; }
    }
  }
  return { text, bg, textToken, bgToken };
}
