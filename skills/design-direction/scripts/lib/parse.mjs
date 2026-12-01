// Lightweight, regex-based extraction of CSS, classes, tags and visible text from
// HTML, CSS, JSX/TSX, Vue, Svelte and Astro sources. It does not build a DOM and
// does not run code: it reads the source text only.

export const MARKUP_EXT = new Set(['.html', '.htm', '.vue', '.svelte', '.astro']);
export const STYLE_EXT = new Set(['.css', '.scss', '.sass', '.less', '.pcss']);
export const SCRIPT_EXT = new Set(['.jsx', '.tsx', '.js', '.ts', '.mjs', '.mdx']);

// Maps a character offset to a 1-based line number.
export function lineIndex(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
  return (offset) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= offset) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
}

// Hard limits that keep every pass linear on hostile or minified input.
const MAX_TAG_CHARS = 2000;
const MAX_INNER_CHARS = 20000;
const MAX_DECL_CHARS = 2000;

// Replaces text with spaces (keeping newlines) so offsets and line numbers stay valid.
const blank = (s) => s.replace(/[^\n]/g, ' ');

// Finds every [start, end) block that opens with `openRe` and closes with `closeRe`, in one
// left-to-right pass (no backtracking regex). An unclosed block runs to the end of the text.
export function findBlocks(text, openRe, closeRe) {
  const blocks = [];
  const open = new RegExp(openRe.source, openRe.flags.includes('g') ? openRe.flags : `${openRe.flags}g`);
  const close = new RegExp(closeRe.source, closeRe.flags.includes('g') ? closeRe.flags : `${closeRe.flags}g`);
  let pos = 0;
  while (pos < text.length) {
    open.lastIndex = pos;
    const o = open.exec(text);
    if (!o) break;
    close.lastIndex = o.index + o[0].length;
    const c = close.exec(text);
    const end = c ? c.index + c[0].length : text.length;
    blocks.push({ start: o.index, contentStart: o.index + o[0].length, contentEnd: c ? c.index : text.length, end });
    if (!c) break;
    pos = end;
  }
  return blocks;
}

export function blankBlocks(text, openRe, closeRe) {
  const blocks = findBlocks(text, openRe, closeRe);
  if (!blocks.length) return text;
  let out = '';
  let pos = 0;
  for (const b of blocks) {
    out += text.slice(pos, b.start) + blank(text.slice(b.start, b.end));
    pos = b.end;
  }
  return out + text.slice(pos);
}

export const stripCssComments = (css) => blankBlocks(css, /\/\*/g, /\*\//g);

function splitDeclarations(body) {
  const decls = [];
  let depth = 0;
  let current = '';
  for (const ch of body) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ';' && depth === 0) {
      decls.push(current);
      current = '';
    } else current += ch;
  }
  decls.push(current);
  return decls
    .filter((d) => d.length <= MAX_DECL_CHARS)
    .map((d) => {
      const i = d.indexOf(':');
      if (i < 0) return null;
      const prop = d.slice(0, i).trim().toLowerCase();
      const value = d.slice(i + 1).replace(/!important/i, '').trim();
      return prop && value && /^[-a-z]+$/.test(prop) ? [prop, value] : null;
    })
    .filter(Boolean);
}

// Parses CSS into leaf rule blocks. `offset` is where `css` starts inside the file.
// Each block: { selector, decls: [[prop, value]], offset, atRules: [string] }.
export function parseCss(rawCss, offset = 0) {
  const css = stripCssComments(rawCss);
  const blocks = [];
  const stack = [];
  let preludeStart = 0;
  let quote = null;
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (quote) {
      if (ch === quote && css[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '{') {
      if (stack.length) stack[stack.length - 1].hasChild = true;
      stack.push({ prelude: css.slice(preludeStart, i).trim(), start: i + 1, hasChild: false });
      preludeStart = i + 1;
    } else if (ch === '}') {
      const frame = stack.pop();
      if (frame && !frame.hasChild) {
        blocks.push({
          selector: frame.prelude,
          decls: splitDeclarations(css.slice(frame.start, i)),
          offset: offset + frame.start,
          atRules: stack.map((f) => f.prelude).filter((p) => p.startsWith('@')),
        });
      }
      preludeStart = i + 1;
    } else if (ch === ';') preludeStart = i + 1;
  }
  return blocks;
}

export function declsFromInlineStyle(style) {
  return splitDeclarations(style);
}

// camelCase React style object keys to CSS properties: { backgroundColor: '#fff' }.
export function declsFromStyleObject(objText) {
  const decls = [];
  for (const m of objText.matchAll(/([A-Za-z]+)\s*:\s*(['"`])([^'"`]*)\2/g)) {
    decls.push([m[1].replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), m[3]]);
  }
  return decls;
}

// Attribute values: "x", 'x', {x} (one level of nested braces) or bare. Only ever run on
// one tag's attribute text, which findTags caps at MAX_TAG_CHARS.
const ATTR_RE = /([^\s=/>]+)(?:\s*=\s*("[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\}|[^\s>]+))?/g;
const TAG_NAME_RE = /[A-Za-z][\w.:-]{0,60}/y;

export function parseAttrs(text) {
  const attrs = {};
  for (const m of (text || '').matchAll(ATTR_RE)) {
    let v = m[2] ?? '';
    if (/^["']/.test(v)) v = v.slice(1, -1);
    else if (v.startsWith('{')) v = v.slice(1, -1).trim();
    attrs[m[1]] = v;
  }
  return attrs;
}

// Scans from just after a tag name to its closing ">", honoring quotes and JSX braces.
// Returns the index of ">" or -1 (another "<" outside braces, too long, or too deeply nested).
function scanTagEnd(text, from, tagStart) {
  let quote = null;
  let depth = 0;
  for (let j = from; j < text.length && j - tagStart < MAX_TAG_CHARS; j++) {
    const ch = text[j];
    if (ch === '<' && depth <= 0) return -1;
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '{') {
      if (++depth > 3) return -1;
    } else if (ch === '}') depth--;
    else if (ch === '>' && depth <= 0) return j;
  }
  return -1;
}

// Opening and self-closing tags, found in one linear pass.
export function findTags(text) {
  const tags = [];
  let pos = 0;
  while (pos < text.length) {
    const i = text.indexOf('<', pos);
    if (i < 0) break;
    TAG_NAME_RE.lastIndex = i + 1;
    const name = TAG_NAME_RE.exec(text);
    if (!name) { pos = i + 1; continue; }
    const nameEnd = i + 1 + name[0].length;
    const gt = scanTagEnd(text, nameEnd, i);
    if (gt < 0) { pos = i + 1; continue; }
    let attrText = text.slice(nameEnd, gt);
    const selfClosing = /\/\s*$/.test(attrText);
    if (selfClosing) attrText = attrText.replace(/\/\s*$/, '');
    tags.push({ name: name[0].toLowerCase(), rawName: name[0], attrs: parseAttrs(attrText), offset: i, end: gt + 1, selfClosing });
    pos = gt + 1;
  }
  return tags;
}

// Class strings from class="", className="", className={'...'}, className={`...`}, :class="'...'".
export function classListOf(attrs) {
  const raw = attrs.class ?? attrs.className ?? attrs['class:list'] ?? '';
  const literal = raw.replace(/\$\{[^}]{0,500}\}/g, ' ').match(/[`'"]([^`'"]*)[`'"]/g);
  const text = literal ? literal.map((s) => s.slice(1, -1)).join(' ') : raw;
  return text.split(/\s+/).filter((c) => c && !/[{}()]/.test(c));
}

function closingTagIndex(text) {
  const byName = new Map();
  for (const m of text.matchAll(/<\/([A-Za-z][\w.:-]{0,60})[ \t\n]{0,20}>/g)) {
    const key = m[1].toLowerCase();
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(m.index);
  }
  return byName;
}

function firstAfter(sorted, value) {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] < value) lo = mid + 1;
    else hi = mid;
  }
  return lo < sorted.length ? sorted[lo] : -1;
}

// Inner content of <tag>...</tag> for tag names matching `names` (regex sources, case-insensitive).
// Pairs each opening tag with the next closing tag of the same name, like a non-greedy match.
export function elementsByName(text, names, tags = findTags(text)) {
  const nameRe = new RegExp(`^(?:${names.join('|')})$`, 'i');
  const closes = closingTagIndex(text);
  const out = [];
  for (const tag of tags) {
    if (tag.selfClosing || !nameRe.test(tag.rawName)) continue;
    const close = firstAfter(closes.get(tag.name) ?? [], tag.end);
    if (close < 0 || close - tag.end > MAX_INNER_CHARS) continue;
    out.push({ name: tag.name, attrs: tag.attrs, inner: text.slice(tag.end, close), offset: tag.offset });
  }
  return out;
}

export const stripTags = (html) => html.replace(/<[^<>]{0,2000}>/g, ' ').replace(/\{[^{}]{0,2000}\}/g, ' ');

// Text a visitor would read: no <script>/<style>, no comments, no tags.
export function visibleText(text, kind) {
  let t = text;
  t = blankBlocks(t, /<script\b/gi, /<\/script\s{0,20}>/gi);
  t = blankBlocks(t, /<style\b/gi, /<\/style\s{0,20}>/gi);
  t = blankBlocks(t, /<!--/g, /-->/g);
  // Code samples are not marketing copy.
  t = blankBlocks(t, /<pre\b/gi, /<\/pre\s{0,20}>/gi);
  t = blankBlocks(t, /<code\b/gi, /<\/code\s{0,20}>/gi);
  if (kind === 'script') t = blankBlocks(t, /\/\*/g, /\*\//g).replace(/^[ \t]*\/\/[^\n]*$/gm, blank);
  return t.replace(/<[^<>]{0,2000}>/g, blank);
}

// Builds the per-file model every rule reads.
export function extractDocument(path, text, ext) {
  const kind = STYLE_EXT.has(ext) ? 'style' : MARKUP_EXT.has(ext) ? 'markup' : 'script';
  const lineOf = lineIndex(text);
  const doc = { path, ext, kind, text, lineOf, cssBlocks: [], tags: [], inlineDecls: [], visible: '' };
  if (kind === 'style') {
    doc.cssBlocks = parseCss(text, 0);
    return doc;
  }
  for (const b of findBlocks(text, /<style\b[^<>]{0,500}>/gi, /<\/style\s{0,20}>/gi)) {
    doc.cssBlocks.push(...parseCss(text.slice(b.contentStart, b.contentEnd), b.contentStart));
  }
  const withoutScripts = blankBlocks(blankBlocks(text, /<script\b/gi, /<\/script\s{0,20}>/gi), /<style\b/gi, /<\/style\s{0,20}>/gi);
  doc.markup = kind === 'markup' ? withoutScripts : text;
  doc.tags = findTags(doc.markup);
  for (const tag of doc.tags) {
    const style = tag.attrs.style;
    if (!style) continue;
    const decls = style.startsWith('{') || /^[A-Za-z]+\s*:/.test(style) && /['"`]/.test(style)
      ? declsFromStyleObject(style)
      : declsFromInlineStyle(style);
    if (decls.length) doc.inlineDecls.push({ decls, offset: tag.offset, tag });
  }
  doc.visible = visibleText(text, kind);
  return doc;
}
