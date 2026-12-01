// Accessibility basics that can be read from source. Not a replacement for an audit with a browser.
import { blend, contrastRatio, isGrayish, luminance, parseColor, toHex } from './color.mjs';
import { classListOf, elementsByName, stripTags } from './parse.mjs';
import { solidBackground } from './context.mjs';
import { textAndBackground } from './tailwind.mjs';

const AA_NORMAL = 4.5;
const AA_LARGE = 3;
const MIN_TARGET_PX = 24;
const fmt = (r) => r.toFixed(2);
// Only mid grays are guessed against the page background: white or near-black text with no
// background of its own almost always sits on a surface this scan cannot see.
const isMidGray = (c) => isGrayish(c) && luminance(c) > 0.05 && luminance(c) < 0.6;
const at = (doc, offset, message, evidence) => ({ file: doc.path, line: doc.lineOf(offset), message, evidence });

function lastValue(decls, props) {
  let v = null;
  for (const [p, value] of decls) if (props.includes(p)) v = value;
  return v;
}

function pxOf(value) {
  const m = String(value ?? '').match(/^([\d.]+)(px|rem|em)$/);
  if (!m) return null;
  return Number.parseFloat(m[1]) * (m[2] === 'px' ? 1 : 16);
}

function isLargeCss(decls, resolve) {
  const size = pxOf(resolve(lastValue(decls, ['font-size']) ?? ''));
  const weight = Number.parseInt(lastValue(decls, ['font-weight']) ?? '400', 10) || (/bold/.test(lastValue(decls, ['font-weight']) ?? '') ? 700 : 400);
  return size !== null && (size >= 24 || (size >= 18.66 && weight >= 700));
}

const isLargeTw = (classes) => classes.some((c) => /^text-(?:[2-9]xl)$/.test(c)) || (classes.includes('text-xl') && classes.some((c) => /^font-(bold|extrabold|black)$/.test(c)));

function cssPairs(ctx) {
  const out = [];
  for (const doc of ctx.docs) {
    const blocks = [
      ...doc.cssBlocks.filter((b) => !b.atRules.some((a) => /prefers-color-scheme:\s*dark/.test(a)) && !/:disabled|\[disabled\]|::placeholder/.test(b.selector)),
      ...doc.inlineDecls.map((d) => ({ decls: d.decls, offset: d.offset, selector: 'style=""' })),
    ];
    for (const block of blocks) {
      const fgRaw = lastValue(block.decls, ['color']);
      const fg = fgRaw ? parseColor(ctx.resolve(fgRaw)) : null;
      const bgRaw = lastValue(block.decls, ['background', 'background-color']);
      const bg = solidBackground(bgRaw, ctx.resolve);
      if (fg && bg) out.push({ doc, offset: block.offset, fg, bg, large: isLargeCss(block.decls, ctx.resolve), where: block.selector, exact: true });
      else if (fg && !bgRaw && ctx.pageBg && isMidGray(fg)) out.push({ doc, offset: block.offset, fg, bg: ctx.pageBg, large: isLargeCss(block.decls, ctx.resolve), where: block.selector, exact: false });
    }
  }
  return out;
}

function twPairs(ctx) {
  const out = [];
  const darkSurfaces = (doc) => /(?<![\w-])bg-(?:(?:slate|gray|zinc|neutral|stone)-(?:7|8|9)\d0|black)(?![\w-])/.test(doc.text);
  const pageIsLight = ctx.pageBg && luminance(ctx.pageBg) > 0.5;
  for (const doc of ctx.docs) {
    const guessAllowed = pageIsLight && !darkSurfaces(doc);
    for (const tag of doc.tags) {
      const classes = classListOf(tag.attrs);
      const { text, bg, textToken, bgToken } = textAndBackground(classes);
      if (!text) continue;
      if (bg) out.push({ doc, offset: tag.offset, fg: text, bg, large: isLargeTw(classes), where: `${textToken} on ${bgToken}`, exact: true });
      else if (guessAllowed && isMidGray(text) && tag.name !== 'body' && tag.name !== 'html') out.push({ doc, offset: tag.offset, fg: text, bg: ctx.pageBg, large: isLargeTw(classes), where: `${textToken} on the page background`, exact: false });
    }
  }
  return out;
}

// band: 'aa' = exact pairs from 3:1 up to the AA threshold, 'severe' = exact pairs below 3:1,
// 'likely' = gray text guessed against the page background.
function contrastFindings(ctx, band) {
  const exact = band !== 'likely';
  const pairs = [...cssPairs(ctx), ...twPairs(ctx)].filter((p) => p.exact === exact);
  if (exact && ctx.pageText && ctx.pageBg && ctx.pageBgKnown) {
    const doc = ctx.docs.find((d) => d.kind !== 'script') ?? ctx.docs[0];
    pairs.push({ doc, offset: 0, fg: ctx.pageText, bg: ctx.pageBg, large: false, where: 'page text on page background', exact: true });
  }
  const out = [];
  const WHITE = { r: 255, g: 255, b: 255, a: 1 };
  for (const p of pairs) {
    if (p.fg.a === 0) continue;
    // A translucent surface sits on the page background (white when unknown).
    const bg = p.bg.a < 1 ? blend(p.bg, ctx.pageBg ?? WHITE) : p.bg;
    const ratio = contrastRatio(p.fg, bg);
    const need = p.large ? AA_LARGE : AA_NORMAL;
    if (ratio >= need) continue;
    if (band === 'severe' && ratio >= AA_LARGE) continue;
    if (band === 'aa' && ratio < AA_LARGE) continue;
    const head = band === 'likely' ? 'Likely low' : band === 'severe' ? 'Unreadable' : 'Low';
    const fgHex = toHex(blend(p.fg, bg));
    out.push(at(p.doc, p.offset, `${head} contrast: ${fgHex} on ${toHex(bg)} is ${fmt(ratio)}:1, needs ${need}:1 (${p.where}).`, `${fgHex}/${toHex(bg)}`));
  }
  return out;
}

function missingAlt(ctx) {
  const out = [];
  for (const doc of ctx.docs) {
    for (const tag of doc.tags) {
      if (tag.name !== 'img' && tag.rawName !== 'Image') continue;
      const a = tag.attrs;
      if ('alt' in a || a['aria-hidden'] === 'true' || a.role === 'presentation') continue;
      out.push(at(doc, tag.offset, 'Image without an alt attribute (use alt="" if it is decorative).', (a.src ?? '').slice(0, 60)));
    }
  }
  return out;
}

function focusStyles(ctx) {
  let removal = null;
  let replacement = false;
  for (const doc of ctx.docs) {
    for (const m of doc.text.matchAll(/(?<![\w-])(?:[\w-]{1,30}:){0,5}outline-none(?![\w-])/g)) removal ??= { doc, offset: m.index };
    if (/(?<![\w-])(?:focus|focus-visible|focus-within):(?:ring|outline-(?!none)|border|shadow|bg|underline)/.test(doc.text)) replacement = true;
    for (const b of doc.cssBlocks) {
      const outline = lastValue(b.decls, ['outline']);
      if (outline && /^(none|0)\b/.test(outline) && !/:focus-visible/.test(b.selector)) removal ??= { doc, offset: b.offset };
      if (/:focus/.test(b.selector) && b.decls.some(([p, v]) => (p === 'outline' && !/^(none|0)\b/.test(v)) || p === 'box-shadow' || p.startsWith('outline-') || p.startsWith('border') || p === 'text-decoration')) replacement = true;
    }
  }
  if (!removal || replacement) return [];
  return [at(removal.doc, removal.offset, 'Focus outline removed with no visible :focus-visible replacement. Keyboard users lose their place.', 'outline: none')];
}

function reducedMotion(ctx) {
  let motion = null;
  let guarded = false;
  for (const doc of ctx.docs) {
    if (/prefers-reduced-motion|(?<![\w-])motion-(?:reduce|safe):/.test(doc.text)) guarded = true;
    const m = doc.text.match(/@keyframes\s+[\w-]+|(?<![\w-])animate-(?!none)[a-z]+(?![\w-])|animation\s{0,10}:\s{0,10}(?!none)[^;}\n"']{1,200}/);
    if (m && !motion) motion = { doc, offset: m.index, token: m[0].trim() };
  }
  if (!motion || guarded) return [];
  return [at(motion.doc, motion.offset, `Animation without a prefers-reduced-motion fallback (${motion.token}).`, motion.token)];
}

function twSizePx(classes, axis) {
  for (const c of classes) {
    const m = c.match(new RegExp(`^(?:${axis}|size)-(\\d+(?:\\.5)?|\\[(\\d+)px\\])$`));
    if (m) return m[2] ? Number(m[2]) : Number(m[1]) * 4;
  }
  return null;
}

function hitTargets(ctx) {
  const out = [];
  for (const doc of ctx.docs) {
    for (const tag of doc.tags) {
      if (tag.name !== 'button' && tag.name !== 'a') continue;
      const classes = classListOf(tag.attrs);
      const h = twSizePx(classes, 'h');
      const w = twSizePx(classes, 'w');
      const padded = classes.some((c) => /^p[xy]?-(?:[1-9]|\[)/.test(c));
      const smallest = Math.min(h ?? Infinity, w ?? Infinity);
      if (smallest < MIN_TARGET_PX && !padded) out.push(at(doc, tag.offset, `<${tag.name}> about ${smallest}px; targets need at least ${MIN_TARGET_PX}x${MIN_TARGET_PX}px (44px for touch is better).`, classes.join(' ').slice(0, 60)));
    }
    for (const b of doc.cssBlocks) {
      if (!/button|btn|icon|close|toggle/i.test(b.selector)) continue;
      const sizes = ['height', 'width', 'min-height'].map((p) => pxOf(lastValue(b.decls, [p]))).filter((x) => x !== null);
      const pad = pxOf((lastValue(b.decls, ['padding']) ?? '0').split(/\s+/)[0]) ?? 0;
      const smallest = Math.min(...sizes);
      if (sizes.length && smallest < MIN_TARGET_PX && pad < 4) out.push(at(doc, b.offset, `${b.selector} is ${smallest}px; targets need at least ${MIN_TARGET_PX}x${MIN_TARGET_PX}px.`, b.selector));
    }
  }
  return out;
}

function documentBasics(ctx) {
  const out = [];
  for (const doc of ctx.docs) {
    if (!['.html', '.htm'].includes(doc.ext)) continue;
    const html = doc.tags.find((t) => t.name === 'html');
    if (html && !html.attrs.lang) out.push(at(doc, html.offset, '<html> has no lang attribute.', '<html>'));
    if (html && !doc.tags.some((t) => t.name === 'meta' && t.attrs.name === 'viewport')) out.push(at(doc, html.offset, 'No <meta name="viewport">; the page will not lay out for phones.', 'viewport'));
  }
  return out;
}

function headingOrder(ctx) {
  const out = [];
  for (const doc of ctx.docs) {
    const heads = doc.tags.filter((t) => /^h[1-6]$/.test(t.name)).map((t) => ({ level: Number(t.name[1]), offset: t.offset }));
    if (!heads.length) continue;
    let prev = null;
    for (const h of heads) {
      if (prev && h.level > prev + 1) out.push(at(doc, h.offset, `Heading jumps from h${prev} to h${h.level}.`, `h${prev} -> h${h.level}`));
      prev = h.level;
    }
    const isPage = ['.html', '.htm'].includes(doc.ext);
    const h1s = heads.filter((h) => h.level === 1).length;
    if (isPage && h1s === 0) out.push(at(doc, heads[0].offset, 'Page has headings but no <h1>.', 'no h1'));
    if (isPage && h1s > 1) out.push(at(doc, heads.find((h) => h.level === 1).offset, `${h1s} <h1> elements on one page.`, 'multiple h1'));
  }
  return out;
}

// Largest value in a sorted array that is below `limit`, or -1.
function lastBefore(sorted, limit) {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] < limit) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 ? sorted[lo - 1] : -1;
}

const NO_LABEL_TYPES = new Set(['hidden', 'submit', 'button', 'reset', 'image']);

function formLabels(ctx) {
  const out = [];
  for (const doc of ctx.docs) {
    const src = doc.markup ?? doc.text;
    const opens = [...src.matchAll(/<label\b/gi)].map((m) => m.index);
    const closes = [...src.matchAll(/<\/label/gi)].map((m) => m.index);
    const labelled = new Set([...src.matchAll(/(?:for|htmlFor)\s{0,5}=\s{0,5}["'{]\s{0,5}["']?([\w-]{1,100})/g)].map((m) => m[1]));
    for (const tag of doc.tags) {
      if (!['input', 'select', 'textarea'].includes(tag.name)) continue;
      const a = tag.attrs;
      if (tag.name === 'input' && NO_LABEL_TYPES.has((a.type ?? 'text').toLowerCase())) continue;
      if (a['aria-label'] || a['aria-labelledby'] || a.title || (a.id && labelled.has(a.id))) continue;
      if (lastBefore(opens, tag.offset) > lastBefore(closes, tag.offset)) continue;
      out.push(at(doc, tag.offset, `<${tag.name}> has no label (a placeholder is not a label).`, a.name ?? a.placeholder ?? tag.name));
    }
  }
  return out;
}

function iconButtons(ctx) {
  const out = [];
  for (const doc of ctx.docs) {
    for (const el of elementsByName(doc.markup ?? doc.text, ['button', 'a'])) {
      const a = el.attrs;
      if (a['aria-label'] || a['aria-labelledby'] || a.title) continue;
      if (/\balt\s*=\s*["'][^"']+["']/.test(el.inner)) continue;
      if (/[\p{L}\p{N}]/u.test(stripTags(el.inner))) continue;
      if (/\{[^}]{1,500}\}/.test(el.inner)) continue; // JSX expression may render text
      out.push(at(doc, el.offset, `<${el.name}> with no text and no aria-label; screen readers announce nothing useful.`, el.inner.replace(/\s+/g, ' ').trim().slice(0, 50)));
    }
  }
  return out;
}

export const A11Y_RULES = [
  { id: 'unreadable-contrast', severity: 'high', weight: 12, cap: 24, title: 'Text contrast below 3:1', fix: 'This fails for every text size. Darken the text or change the surface until body text reaches 4.5:1.', check: (ctx) => contrastFindings(ctx, 'severe') },
  { id: 'low-contrast', severity: 'high', weight: 4, cap: 16, title: 'Text contrast below WCAG AA', fix: 'Darken the text or lighten the surface until body text reaches 4.5:1 and large text 3:1.', check: (ctx) => contrastFindings(ctx, 'aa') },
  { id: 'likely-low-contrast', severity: 'medium', weight: 2, cap: 8, title: 'Gray text that is probably below AA', fix: 'Check the real surface behind this text; gray body text on a light page usually needs to be darker.', check: (ctx) => contrastFindings(ctx, 'likely') },
  { id: 'img-alt', severity: 'high', weight: 4, cap: 12, title: 'Images without alt', fix: 'Describe what the image shows for the reader, or alt="" if it is decoration.', check: missingAlt },
  { id: 'focus-visible', severity: 'high', weight: 6, cap: 6, title: 'Focus indicator removed', fix: 'Add :focus-visible { outline: 2px solid <accent>; outline-offset: 2px } (or focus-visible:ring-2).', check: focusStyles },
  { id: 'reduced-motion', severity: 'medium', weight: 4, cap: 4, title: 'No reduced-motion fallback', fix: 'Wrap animations in @media (prefers-reduced-motion: no-preference) or use motion-safe:.', check: reducedMotion },
  { id: 'hit-target', severity: 'medium', weight: 3, cap: 9, title: 'Small hit targets', fix: 'Make buttons and links at least 24x24px (44x44px on touch) with padding or min-height.', check: hitTargets },
  { id: 'document-basics', severity: 'medium', weight: 2, cap: 4, title: 'Missing lang or viewport', fix: 'Add <html lang="..."> and <meta name="viewport" content="width=device-width, initial-scale=1">.', check: documentBasics },
  { id: 'heading-order', severity: 'low', weight: 2, cap: 6, title: 'Heading structure', fix: 'One h1 per page, then h2, h3 in order without skipping levels.', check: headingOrder },
  { id: 'form-label', severity: 'high', weight: 4, cap: 12, title: 'Form fields without labels', fix: 'A visible <label for> for each field (or aria-label when the context makes it obvious).', check: formLabels },
  { id: 'button-name', severity: 'high', weight: 4, cap: 12, title: 'Buttons and links with no accessible name', fix: 'Add visible text, or aria-label on icon-only controls.', check: iconButtons },
];
