// Project-wide facts shared by the rules: CSS variables, page colors, font families.
import { findColors, parseColor } from './color.mjs';
import { classListOf } from './parse.mjs';
import { textAndBackground } from './tailwind.mjs';

const ROOT_SELECTOR = /(^|,)\s*(:root|html|body|@theme)\b/;
const MAX_VAR_DEPTH = 6;

function collectVars(docs) {
  const rootVars = new Map();
  const otherVars = new Map();
  for (const doc of docs) {
    for (const block of doc.cssBlocks) {
      const isRoot = ROOT_SELECTOR.test(block.selector) || block.selector.startsWith('@theme');
      for (const [prop, value] of block.decls) {
        if (!prop.startsWith('--')) continue;
        const target = isRoot ? rootVars : otherVars;
        if (!target.has(prop)) target.set(prop, value);
      }
    }
  }
  return new Map([...otherVars, ...rootVars]);
}

export function makeResolver(vars) {
  return function resolve(value, depth = 0) {
    if (!value || depth > MAX_VAR_DEPTH || !value.includes('var(')) return value;
    const replaced = value.replace(/var\(\s{0,10}(--[\w-]{1,80})\s{0,10}(?:,\s{0,10}((?:[^()]|\([^()]{0,200}\)){0,400}))?\)/g, (_, name, fallback) => {
      if (vars.has(name)) return vars.get(name);
      return fallback ?? `var(${name})`;
    });
    return replaced === value ? value : resolve(replaced, depth + 1);
  };
}

function lastDecl(decls, props) {
  let found = null;
  for (const [prop, value] of decls) if (props.includes(prop)) found = value;
  return found;
}

// A solid color from a background value; null for gradients, images or unknowns.
export function solidBackground(value, resolve) {
  if (!value) return null;
  const v = resolve(value);
  if (/gradient\(|url\(/i.test(v)) return null;
  const colors = findColors(v);
  return colors.length === 1 ? colors[0].color : null;
}

function pageColorsFromCss(docs, resolve) {
  let bg = null;
  let text = null;
  for (const doc of docs) {
    for (const block of doc.cssBlocks) {
      if (block.atRules.some((a) => /prefers-color-scheme:\s*dark/.test(a))) continue;
      if (!/(^|,)\s*(:root|html|body)\s*($|,)/.test(block.selector)) continue;
      const b = solidBackground(lastDecl(block.decls, ['background', 'background-color']), resolve);
      const c = lastDecl(block.decls, ['color']);
      if (b) bg = b;
      if (c) text = parseColor(resolve(c)) ?? text;
    }
  }
  return { bg, text };
}

function pageColorsFromClasses(docs) {
  let bg = null;
  let text = null;
  for (const doc of docs) {
    for (const tag of doc.tags) {
      if (tag.name !== 'body' && tag.name !== 'html') continue;
      const pair = textAndBackground(classListOf(tag.attrs));
      bg = pair.bg ?? bg;
      text = pair.text ?? text;
    }
  }
  return { bg, text };
}

const GENERIC = new Set(['inherit', 'initial', 'unset', 'revert', 'revert-layer', '']);
export const MONO_RE = /mono|code|courier|consolas|menlo|monaco|ui-monospace|^monospace$/i;

function firstFamily(list) {
  const first = String(list).split(',')[0] ?? '';
  return first.trim().replace(/^['"]|['"]$/g, '').trim().toLowerCase();
}

function fontFromShorthand(value) {
  const m = value.match(/(?:^|\s)[\d.]+(?:px|rem|em|%|pt|vw|vh|ch)(?:\s*\/\s*[\w.%]+)?\s+(.+)$/);
  return m ? m[1] : null;
}

function familiesFromCss(docs, resolve, add) {
  for (const doc of docs) {
    const blocks = [...doc.cssBlocks, ...doc.inlineDecls.map((d) => ({ decls: d.decls, offset: d.offset }))];
    for (const block of blocks) {
      for (const [prop, value] of block.decls) {
        let list = null;
        const isFontVar = /^--font(-|$)/.test(prop) && !/^--font-(size|weight|feature|variation)/.test(prop);
        if (prop === 'font-family' || isFontVar) list = value;
        else if (prop === 'font') list = fontFromShorthand(resolve(value));
        if (list) add(firstFamily(resolve(list)), doc, block.offset);
      }
    }
  }
}

function familiesFromSource(docs, add) {
  for (const doc of docs) {
    const t = doc.text;
    for (const m of t.matchAll(/fonts\.(?:googleapis|bunny)\.net\/css2?\?([^"'\s)]{1,1000})/g)) {
      for (const f of m[1].matchAll(/family=([^&:;"']+)/g)) add(decodeURIComponent(f[1]).replace(/\+/g, ' ').toLowerCase(), doc, m.index);
    }
    for (const m of t.matchAll(/import\s{0,10}\{([^}]{1,500})\}\s{0,10}from\s{0,10}['"]next\/font\/google['"]/g)) {
      for (const name of m[1].split(',')) add(name.trim().replace(/_/g, ' ').toLowerCase(), doc, m.index);
    }
    for (const m of t.matchAll(/fontFamily\s{0,10}:\s{0,10}\{([^{}]{0,2000})\}/g)) {
      for (const arr of m[1].matchAll(/\[\s{0,10}['"`]([^'"`]{1,200})['"`]/g)) add(arr[1].toLowerCase(), doc, m.index);
    }
    for (const m of t.matchAll(/fontFamily\s{0,10}:\s{0,10}['"`]([^'"`]{1,200})['"`]/g)) add(firstFamily(m[1]), doc, m.index);
  }
}

function collectFonts(docs, resolve) {
  const families = new Map();
  const add = (name, doc, offset) => {
    if (!name || GENERIC.has(name) || name.startsWith('var(')) return;
    if (!families.has(name)) families.set(name, { file: doc.path, line: doc.lineOf(offset ?? 0) });
  };
  familiesFromCss(docs, resolve, add);
  familiesFromSource(docs, add);
  return families;
}

export function buildContext(docs, options = {}) {
  const vars = collectVars(docs);
  const resolve = makeResolver(vars);
  const fromCss = pageColorsFromCss(docs, resolve);
  const fromClasses = pageColorsFromClasses(docs);
  const hasMarkup = docs.some((d) => d.kind === 'markup');
  const WHITE = { r: 255, g: 255, b: 255, a: 1 };
  const BLACK = { r: 0, g: 0, b: 0, a: 1 };
  const pageBgKnown = Boolean(fromClasses.bg || fromCss.bg);
  return {
    docs,
    options,
    vars,
    resolve,
    pageBg: fromClasses.bg ?? fromCss.bg ?? (hasMarkup ? WHITE : null),
    pageText: fromClasses.text ?? fromCss.text ?? (hasMarkup ? BLACK : null),
    pageBgKnown,
    fonts: collectFonts(docs, resolve),
    hasMarkupOrStyle: docs.some((d) => d.kind !== 'script'),
  };
}

