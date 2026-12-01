#!/usr/bin/env node
// Held-out review checks, independent of the pack's own scanner.
//   node checks.mjs contrast FILE          WCAG ratios of resolvable color/background pairs (JSON)
//   node checks.mjs diff ORIGINAL FILE     lines added/removed vs ORIGINAL (JSON)
//   node checks.mjs lines FILE             non-empty line count (JSON)
// Always prints JSON and exits 0; the eval runner compares numbers via json_path.
import { readFileSync, existsSync } from 'node:fs';

const NAMED = { white: '#ffffff', black: '#000000', transparent: null };

function parseColor(raw, vars, depth = 0) {
  if (!raw || depth > 8) return null;
  let v = raw.trim().replace(/\s*!important$/, '').toLowerCase();
  const varM = v.match(/^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/);
  if (varM) return parseColor(vars[varM[1]] ?? varM[2], vars, depth + 1);
  if (v in NAMED) return NAMED[v] ? parseColor(NAMED[v], vars) : null;
  let m = v.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
    if (h.length === 8 && h.slice(6) !== 'ff') return null;
    if (h.length !== 6 && h.length !== 8) return null;
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  m = v.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    if (m[4] !== undefined && parseFloat(m[4]) < (m[4].endsWith('%') ? 100 : 1)) return null;
    return [m[1], m[2], m[3]].map(Number);
  }
  m = v.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    if (m[4] !== undefined && parseFloat(m[4]) < (m[4].endsWith('%') ? 100 : 1)) return null;
    const h = Number(m[1]) / 360, s = Number(m[2]) / 100, l = Number(m[3]) / 100;
    const f = (n) => { const k = (n + h * 12) % 12; const a = s * Math.min(l, 1 - l); return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
    return [f(0), f(8), f(4)].map(Math.round);
  }
  return null;
}

function luminance([r, g, b]) {
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

function declsOf(body) {
  const out = {};
  for (const part of body.split(';')) {
    const i = part.indexOf(':');
    if (i > 0) out[part.slice(0, i).trim().toLowerCase()] = part.slice(i + 1).trim();
  }
  return out;
}

function backgroundOf(d) {
  if (d['background-color']) return d['background-color'];
  const bg = d.background;
  if (!bg || /gradient|url\(/i.test(bg)) return null;
  const tok = bg.match(/(#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)|var\([^)]*\)|\b(?:white|black)\b)/i);
  return tok ? tok[0] : null;
}

function contrast(file) {
  const src = readFileSync(file, 'utf8');
  const css = [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), d: declsOf(m[2]) }));
  for (const m of src.matchAll(/style\s*=\s*"([^"]*)"/gi)) rules.push({ sel: '[inline]', d: declsOf(m[1]) });
  const vars = {};
  for (const r of rules) for (const [k, v] of Object.entries(r.d)) if (k.startsWith('--')) vars[k] = v;
  const pairs = [];
  let bodyBg = null, bodyInk = null;
  for (const r of rules) {
    const isRoot = /(^|,)\s*(html|body|:root)\s*(,|$)/i.test(r.sel);
    const fg = r.d.color ? parseColor(r.d.color, vars) : null;
    const bgRaw = backgroundOf(r.d);
    const bg = bgRaw ? parseColor(bgRaw, vars) : null;
    if (isRoot && bg) bodyBg = bg;
    if (isRoot && fg) bodyInk = fg;
    if (fg && bg && !/:hover|:active|::selection|::placeholder|:disabled/i.test(r.sel)) {
      pairs.push({ selector: r.sel.slice(0, 60), ratio: Math.round(ratio(fg, bg) * 100) / 100 });
    }
  }
  const body = bodyInk ? Math.round(ratio(bodyInk, bodyBg ?? [255, 255, 255]) * 100) / 100 : null;
  const minPair = pairs.length ? Math.min(...pairs.map((p) => p.ratio)) : null;
  const ok = (body === null || body >= 4.5) && (minPair === null || minPair >= 3);
  return { body, minPair, pairsChecked: pairs.length, worst: pairs.sort((a, b) => a.ratio - b.ratio).slice(0, 4), ok: ok ? 1 : 0 };
}

function diff(original, file) {
  const norm = (s) => s.replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  const a = norm(readFileSync(original, 'utf8'));
  const b = norm(readFileSync(file, 'utf8'));
  const count = (xs) => xs.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map());
  const ca = count(a), cb = count(b);
  let added = 0, removed = 0;
  for (const [k, n] of cb) added += Math.max(0, n - (ca.get(k) ?? 0));
  for (const [k, n] of ca) removed += Math.max(0, n - (cb.get(k) ?? 0));
  return { added, removed, changed: Math.max(added, removed) };
}

const [cmd, ...rest] = process.argv.slice(2);
try {
  if (rest.some((p) => !existsSync(p))) throw new Error('missing file');
  if (cmd === 'contrast') console.log(JSON.stringify(contrast(rest[0])));
  else if (cmd === 'diff') console.log(JSON.stringify(diff(rest[0], rest[1])));
  else if (cmd === 'lines') console.log(JSON.stringify({ lines: readFileSync(rest[0], 'utf8').split('\n').filter((l) => l.trim()).length }));
  else throw new Error('usage: checks.mjs contrast FILE | diff ORIGINAL FILE | lines FILE');
} catch (err) {
  console.log(JSON.stringify({ error: err.message }));
}
