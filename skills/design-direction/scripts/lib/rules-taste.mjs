// Rules for the measurable "AI look". Each rule returns findings; the scorer applies weights.
import { findColors, isPurpleish, isSaturated, toHex } from './color.mjs';
import { classListOf, elementsByName, stripTags } from './parse.mjs';
import { MONO_RE } from './context.mjs';
import { tailwindColor } from './tailwind.mjs';

const EMOJI_RE = /(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}️)/gu;
const TW = (body) => new RegExp(`(?<![\\w-])(?:[\\w-]{1,30}:){0,5}!?${body}(?![\\w-])`, 'g');

const finding = (doc, offset, message, evidence) => ({ file: doc.path, line: doc.lineOf(offset), message, evidence });

// Every CSS declaration in the project (style blocks, stylesheets, inline styles).
function* allDecls(ctx) {
  for (const doc of ctx.docs) {
    for (const block of doc.cssBlocks) for (const d of block.decls) yield { doc, block, offset: block.offset, prop: d[0], value: d[1] };
    for (const inline of doc.inlineDecls) for (const d of inline.decls) yield { doc, block: inline, offset: inline.offset, prop: d[0], value: d[1] };
  }
}

function* matches(ctx, re, kinds = ['markup', 'script', 'style']) {
  for (const doc of ctx.docs) {
    if (!kinds.includes(doc.kind)) continue;
    for (const m of doc.text.matchAll(re)) yield { doc, m };
  }
}

const GRADIENT_RE = /(?:repeating-)?(?:linear|radial|conic)-gradient\((?:[^()]|\([^()]{0,120}\)){0,600}\)/gi;

function purpleGradient(ctx) {
  const out = [];
  for (const { doc, offset, value } of allDecls(ctx)) {
    if (doc.kind === 'script') continue;
    for (const g of ctx.resolve(value).matchAll(GRADIENT_RE)) {
      const hit = findColors(g[0]).find((c) => isPurpleish(c.color));
      if (hit) out.push(finding(doc, offset, `Gradient with an indigo/violet/purple stop (${hit.token}).`, g[0].slice(0, 90)));
    }
  }
  for (const { doc, m } of matches(ctx, GRADIENT_RE, ['script'])) {
    const hit = findColors(m[0]).find((c) => isPurpleish(c.color));
    if (hit) out.push(finding(doc, m.index, `Gradient with an indigo/violet/purple stop (${hit.token}).`, m[0].slice(0, 90)));
  }
  const seenLines = new Set();
  for (const { doc, m } of matches(ctx, TW('(?:from|via|to)-([a-z]+-\\d{2,3}|\\[[^\\]\\s]+\\])(?:\\/\\d+)?'), ['markup', 'script'])) {
    const color = tailwindColor(m[1]);
    const key = `${doc.path}:${doc.lineOf(m.index)}`;
    if (!isPurpleish(color) || seenLines.has(key)) continue;
    seenLines.add(key);
    out.push(finding(doc, m.index, `Tailwind gradient stop in the indigo/violet/purple band (${m[0]}).`, m[0]));
  }
  return out;
}

function purpleAccent(ctx) {
  const hits = [];
  for (const { doc, m } of matches(ctx, TW('(?:bg|text|border|ring|fill|stroke|outline|accent|decoration)-(?:indigo|violet|purple)-[4-7]00'), ['markup', 'script'])) hits.push({ doc, offset: m.index, token: m[0] });
  for (const { doc, offset, prop, value } of allDecls(ctx)) {
    if (!/^(color|background|background-color|border(-\w+)?-color|fill|stroke|accent-color|outline-color)$/.test(prop)) continue;
    const v = ctx.resolve(value);
    if (/gradient\(/.test(v)) continue;
    for (const c of findColors(v)) if (isPurpleish(c.color)) hits.push({ doc, offset, token: c.token });
  }
  if (hits.length < 4) return [];
  const first = hits[0];
  const sample = [...new Set(hits.map((h) => h.token))].slice(0, 4).join(', ');
  return [finding(first.doc, first.offset, `Indigo/violet used as the main accent in ${hits.length} places.`, sample)];
}

function gradientText(ctx) {
  const out = [];
  const seen = new Set();
  for (const { doc, offset, prop, value } of allDecls(ctx)) {
    if (!/^(-webkit-)?background-clip$/.test(prop) || !/\btext\b/.test(value) || seen.has(`${doc.path}:${offset}`)) continue;
    seen.add(`${doc.path}:${offset}`);
    out.push(finding(doc, offset, 'Gradient-filled text (background-clip: text).', `${prop}: ${value}`));
  }
  for (const { doc, m } of matches(ctx, TW('bg-clip-text'), ['markup', 'script'])) out.push(finding(doc, m.index, 'Gradient-filled text (bg-clip-text).', m[0]));
  for (const { doc, m } of matches(ctx, /backgroundClip\s*:\s*['"]text['"]/g, ['script'])) out.push(finding(doc, m.index, 'Gradient-filled text (backgroundClip: text).', m[0]));
  return out;
}

const OVERUSED_FONTS = ['inter', 'roboto', 'arial', 'helvetica', 'helvetica neue', 'open sans', 'poppins', 'montserrat', 'lato',
  'system-ui', '-apple-system', 'blinkmacsystemfont', 'segoe ui', 'ui-sans-serif', 'sans-serif', 'geist', 'geist sans'];

function defaultType(ctx) {
  if (!ctx.hasMarkupOrStyle) return [];
  const allowed = new Set((ctx.options.allowFonts ?? []).map((f) => f.toLowerCase()));
  const overused = new Set(OVERUSED_FONTS.filter((f) => !allowed.has(f)));
  const families = [...ctx.fonts.keys()].filter((f) => !MONO_RE.test(f));
  if (families.some((f) => !overused.has(f))) return [];
  const doc = ctx.docs.find((d) => d.kind !== 'script');
  const where = families.length ? ctx.fonts.get(families[0]) : { file: doc.path, line: 1 };
  const message = families.length
    ? `Only default UI families in use (${families.join(', ')}). No typeface was chosen for this product.`
    : 'No font-family is declared, so the page falls back to browser or framework defaults.';
  return [{ file: where.file, line: where.line, message, evidence: families.join(', ') || 'none' }];
}

const SYSTEM_STACK = new Set(['system-ui', '-apple-system', 'blinkmacsystemfont', 'segoe ui', 'ui-sans-serif', 'ui-serif', 'sans-serif', 'serif']);

function tooManyFonts(ctx) {
  const families = [...ctx.fonts.keys()].filter((f) => !MONO_RE.test(f) && !SYSTEM_STACK.has(f));
  if (families.length <= 3) return [];
  const first = ctx.fonts.get(families[0]);
  return [{ file: first.file, line: first.line, message: `${families.length} text families in use (${families.join(', ')}). One or two is a decision; four is noise.`, evidence: families.join(', ') }];
}

function emojiInUi(ctx) {
  const out = [];
  const seen = new Set();
  const record = (doc, offset, msg, evidence) => {
    const key = `${doc.path}:${offset}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(finding(doc, offset, msg, evidence));
  };
  for (const doc of ctx.docs) {
    if (doc.kind === 'style') continue;
    const src = doc.markup ?? doc.text;
    for (const el of elementsByName(src, ['h[1-6]', 'button', 'a', 'label', 'summary', 'dt', 'th', 'Button', 'Link'])) {
      const text = stripTags(el.inner);
      const emoji = text.match(EMOJI_RE);
      if (emoji) record(doc, el.offset, `Emoji inside <${el.name}> used as an icon or decoration.`, `${emoji.join('')} ${text.replace(/\s+/g, ' ').trim().slice(0, 50)}`);
    }
    for (const el of elementsByName(src, ['span', 'div', 'i', 'p', 'figure'])) {
      if (el.inner.length > 200) continue;
      const only = el.inner.match(/^\s*((?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F){1,10})\s*$/u);
      if (only) record(doc, el.offset, 'Emoji standing in for an icon.', only[1]);
    }
  }
  return out;
}

function glassmorphism(ctx) {
  const hits = [];
  for (const { doc, offset, prop, value } of allDecls(ctx)) {
    if (/^(-webkit-)?backdrop-filter$/.test(prop) && /blur\(/.test(value)) hits.push({ doc, offset });
  }
  for (const { doc, m } of matches(ctx, TW('backdrop-blur(?:-[a-z0-9]+)?'), ['markup', 'script'])) hits.push({ doc, offset: m.index });
  if (hits.length < 2) return [];
  return [finding(hits[0].doc, hits[0].offset, `Backdrop blur used ${hits.length} times. Frosted glass as a default surface reads as template.`, 'backdrop-filter: blur')];
}

function toPx(value) {
  const m = String(value).trim().match(/^([\d.]+)(px|rem|em)?$/);
  if (!m) return null;
  const n = Number.parseFloat(m[1]);
  return m[2] === 'rem' || m[2] === 'em' ? n * 16 : n;
}

function radiusEverywhere(ctx) {
  const tw = [...matches(ctx, TW('rounded(?:-[tblrsexy]{1,2})?-(?:2xl|3xl|4xl)'), ['markup', 'script'])];
  const big = [];
  let nonZero = 0;
  for (const { doc, offset, prop, value } of allDecls(ctx)) {
    if (prop !== 'border-radius') continue;
    const px = toPx(ctx.resolve(value).split(/\s+/)[0]);
    if (px === null || px === 0 || px >= 999) continue;
    nonZero++;
    if (px >= 16) big.push({ doc, offset, value });
  }
  const cssHeavy = big.length >= 5 && big.length / nonZero >= 0.7;
  if (tw.length < 6 && !cssHeavy) return [];
  const first = tw[0] ? { doc: tw[0].doc, offset: tw[0].m.index } : big[0];
  const count = tw.length + big.length;
  return [finding(first.doc, first.offset, `Large radius (16px+) on ${count} elements. One big radius on everything flattens hierarchy.`, tw[0]?.m[0] ?? big[0].value)];
}

function heavyShadows(ctx) {
  const tw = [...matches(ctx, TW('shadow-(?:xl|2xl)'), ['markup', 'script'])];
  const css = [];
  for (const { doc, offset, prop, value } of allDecls(ctx)) {
    if (prop !== 'box-shadow') continue;
    const lengths = (ctx.resolve(value).match(/-?[\d.]+px/g) ?? []).map((x) => Number.parseFloat(x));
    if (lengths.length >= 3 && lengths[2] >= 30) css.push({ doc, offset });
  }
  const count = tw.length + css.length;
  if (count < 4) return [];
  const first = tw[0] ? { doc: tw[0].doc, offset: tw[0].m.index } : css[0];
  return [finding(first.doc, first.offset, `Large soft shadows on ${count} elements.`, tw[0]?.m[0] ?? 'box-shadow blur >= 30px')];
}

function glow(ctx) {
  const out = [];
  for (const { doc, offset, prop, value } of allDecls(ctx)) {
    if (!/^(box-shadow|text-shadow|filter)$/.test(prop)) continue;
    const v = ctx.resolve(value);
    for (const layer of v.split(/,(?![^(]*\))/)) {
      const zeroOffset = /(^|\s|\()0(px)?\s+0(px)?\s+[\d.]+px/.test(layer);
      const color = findColors(layer)[0]?.color;
      if (zeroOffset && color && isSaturated(color) && color.a >= 0.25) {
        out.push(finding(doc, offset, `Colored glow (${prop} with zero offset in ${toHex(color)}).`, layer.trim().slice(0, 80)));
        break;
      }
    }
  }
  for (const { doc, m } of matches(ctx, TW('shadow-((?!slate|gray|zinc|neutral|stone|black|white)[a-z]+-\\d{2,3})(?:\\/\\d+)?'), ['markup', 'script'])) {
    if (isSaturated(tailwindColor(m[1]))) out.push(finding(doc, m.index, `Colored shadow (${m[0]}).`, m[0]));
  }
  return out;
}

function eyebrowLabels(ctx) {
  const hits = [];
  for (const doc of ctx.docs) {
    for (const tag of doc.tags) {
      const classes = classListOf(tag.attrs);
      if (classes.includes('uppercase') && classes.some((c) => /^tracking-(wide|wider|widest|\[)/.test(c))) hits.push({ doc, offset: tag.offset });
    }
  }
  const MAX_EYEBROW_BLOCKS = 20;
  let checked = 0;
  for (const doc of ctx.docs) {
    for (const block of doc.cssBlocks) {
      if (checked >= MAX_EYEBROW_BLOCKS) break;
      const upper = block.decls.some(([p, v]) => p === 'text-transform' && v === 'uppercase');
      const tracked = block.decls.some(([p, v]) => p === 'letter-spacing' && (/^0?\.(0[89]|[1-9])\d*em$/.test(v) || (toPx(v) ?? 0) >= 1.5));
      if (!upper || !tracked) continue;
      checked++;
      const classes = [...block.selector.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
      const uses = classes.length ? ctx.docs.reduce((n, d) => n + classes.reduce((k, c) => k + (d.text.match(new RegExp(`class(?:Name)?=["'{][^"'}]{0,500}\\b${c}\\b`, 'g'))?.length ?? 0), 0), 0) : 1;
      for (let i = 0; i < Math.max(1, uses); i++) hits.push({ doc, offset: block.offset });
    }
  }
  if (hits.length < 3) return [];
  return [finding(hits[0].doc, hits[0].offset, `${hits.length} uppercase, letter-spaced labels. The tracked eyebrow above every heading is template chrome.`, 'uppercase + tracking')];
}

function decorativeMotion(ctx) {
  const loud = [...matches(ctx, TW('animate-(?:bounce|ping)'), ['markup', 'script'])];
  const pulse = [...matches(ctx, TW('animate-pulse'), ['markup', 'script'])];
  const hover = [...matches(ctx, TW('hover:(?:scale-1(?:0[5-9]|[1-9]\\d)|-translate-y-\\d+)'), ['markup', 'script'])];
  const all = [...loud, ...(pulse.length >= 3 ? pulse : []), ...(hover.length >= 3 ? hover : [])];
  return all.map(({ doc, m }) => finding(doc, m.index, `Decorative motion (${m[0]}).`, m[0]));
}

function transitionAll(ctx) {
  const hits = [...matches(ctx, TW('transition-all'), ['markup', 'script'])].map(({ doc, m }) => ({ doc, offset: m.index }));
  for (const { doc, offset, prop, value } of allDecls(ctx)) if (prop === 'transition' && /^all\b/.test(value)) hits.push({ doc, offset });
  if (hits.length < 3) return [];
  return [finding(hits[0].doc, hits[0].offset, `transition: all in ${hits.length} places. Name the properties that change.`, 'transition-all')];
}

export const TASTE_RULES = [
  { id: 'purple-gradient', severity: 'high', weight: 8, cap: 16, title: 'Indigo/violet/purple gradient', fix: 'Use one flat surface from a palette tied to the product. If a gradient stays, keep it a small tonal shift inside one hue.', check: purpleGradient },
  { id: 'purple-accent', severity: 'medium', weight: 5, cap: 5, title: 'Indigo/violet as the default accent', fix: 'Pick the accent from the product\'s world (material, place, trade) and use it rarely.', check: purpleAccent },
  { id: 'gradient-text', severity: 'medium', weight: 5, cap: 10, title: 'Gradient text', fix: 'Solid text color. Get emphasis from size, weight or placement.', check: gradientText },
  { id: 'default-type', severity: 'high', weight: 8, cap: 8, title: 'Default type only', fix: 'Choose a typeface for the product\'s character (see type-and-color.md) and set a real type scale.', check: defaultType },
  { id: 'too-many-fonts', severity: 'medium', weight: 5, cap: 5, title: 'Too many font families', fix: 'One family, or two with clearly different roles. Mono only for code and figures.', check: tooManyFonts },
  { id: 'emoji-icons', severity: 'high', weight: 3, cap: 12, title: 'Emoji as icons', fix: 'One line-icon set at one size and stroke (inline SVG or the project\'s icon library), or no icon.', check: emojiInUi },
  { id: 'glassmorphism', severity: 'medium', weight: 4, cap: 4, title: 'Glassmorphism by default', fix: 'Opaque surfaces with a hairline border. Keep blur for one specific job (a sticky header over content).', check: glassmorphism },
  { id: 'radius-everywhere', severity: 'low', weight: 3, cap: 3, title: 'Same large radius on everything', fix: 'A radius scale by size: controls 6-10px, cards 12-16px, pills only for small chips.', check: radiusEverywhere },
  { id: 'heavy-shadows', severity: 'low', weight: 3, cap: 3, title: 'Heavy soft shadows', fix: 'Depth from surface steps and hairlines; one small neutral shadow for things that float.', check: heavyShadows },
  { id: 'glow', severity: 'medium', weight: 3, cap: 6, title: 'Colored glow', fix: 'Remove the glow; use a neutral, offset shadow only where something floats.', check: glow },
  { id: 'eyebrow-labels', severity: 'low', weight: 3, cap: 3, title: 'Tracked uppercase eyebrow labels', fix: 'Sentence-case headings that carry their own weight; drop the label above them.', check: eyebrowLabels },
  { id: 'decorative-motion', severity: 'low', weight: 1, cap: 4, title: 'Decorative motion', fix: 'Motion only to show a change of state. One entrance at most.', check: decorativeMotion },
  { id: 'transition-all', severity: 'low', weight: 2, cap: 2, title: 'transition: all', fix: 'Transition named properties (color, background-color, transform, opacity).', check: transitionAll },
];
