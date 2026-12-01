#!/usr/bin/env node
// slop-scan: a static, deterministic check for the measurable "AI look" and basic
// accessibility problems in HTML, CSS, JSX/TSX, Vue, Svelte and Astro sources.
// Zero dependencies, no network, never executes the code it reads. Node >= 18.
//
//   node slop-scan.mjs [paths...] [--json] [--min-score 70] [--ignore id,id]
//                      [--allow-font "Name"] [--max-files 2000] [--list-rules] [--help]
//
// Exit codes: 0 = score >= min-score, 2 = score below min-score, 1 = usage or read error.

import { readFileSync, readdirSync, statSync, existsSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extname, join, relative, resolve, basename } from 'node:path';
import { extractDocument, findBlocks, MARKUP_EXT, STYLE_EXT, SCRIPT_EXT } from './lib/parse.mjs';
import { buildContext } from './lib/context.mjs';
import { TASTE_RULES } from './lib/rules-taste.mjs';
import { COPY_RULES } from './lib/rules-copy.mjs';
import { A11Y_RULES } from './lib/rules-a11y.mjs';

export const VERSION = '1.1.0';
const DEFAULT_MIN_SCORE = 70;
const DEFAULT_MAX_FILES = 2000;
const MAX_FILE_BYTES = 1_500_000;
const LOCATIONS_PER_RULE = 5;
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', 'out', 'coverage', 'vendor', '.cache',
  '.turbo', '.svelte-kit', '.nuxt', '.output', '.vercel', 'storybook-static', '.claude', '.agents', '.codex']);

export const RULES = [
  ...TASTE_RULES.map((r) => ({ ...r, category: 'ai-look' })),
  ...COPY_RULES.map((r) => ({ ...r, category: 'ai-look' })),
  ...A11Y_RULES.map((r) => ({ ...r, category: 'accessibility' })),
];

const HELP = `slop-scan ${VERSION}: static check for AI-look tells and accessibility basics.

Usage: node slop-scan.mjs [paths...] [options]

  paths              files or folders (default: .). Reads .html .htm .css .scss .less .vue
                     .svelte .astro .jsx .tsx .mdx, and .js/.ts files that contain JSX or
                     a Tailwind config. Skips node_modules, dist, build, .next and similar.
  --json             machine-readable output
  --min-score N      pass threshold, 0-100 (default ${DEFAULT_MIN_SCORE})
  --ignore a,b       skip these rule ids
  --allow-font NAME  treat NAME as a deliberate choice, not a default (repeatable)
  --max-files N      stop after N files (default ${DEFAULT_MAX_FILES})
  --list-rules       print every rule id with its weight and exit
  -h, --help         this text

Waive a rule for one file with a comment in that file that says why, for example
  <!-- slop-scan-disable purple-gradient: the client's brand is violet -->
  /* slop-scan-disable default-type: Inter is the brand face */
Only comments count (HTML, CSS and JS comment syntax). Waivers are listed in the output and
under "waived" in --json, so CI can fail on them if it wants to.

Files that are too large (over 1.5 MB) or not a supported type are reported as skipped.

Exit codes: 0 pass, 2 score below --min-score, 1 usage or read error, or no file was scanned.
This is a heuristic over source text, not a rendered-page audit. A high score is not proof
of good design; a low score means there are specific things to look at.`;

export function parseArgs(argv) {
  const args = { paths: [], json: false, minScore: DEFAULT_MIN_SCORE, ignore: new Set(), allowFonts: [], maxFiles: DEFAULT_MAX_FILES, listRules: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`${a} needs a value`);
      return argv[++i];
    };
    if (a === '--json') args.json = true;
    else if (a === '--min-score') {
      const n = Number(next());
      if (!Number.isFinite(n) || n < 0 || n > 100) throw new Error('--min-score must be a number from 0 to 100');
      args.minScore = n;
    } else if (a === '--ignore') next().split(',').map((s) => s.trim()).filter(Boolean).forEach((id) => args.ignore.add(id));
    else if (a === '--allow-font') args.allowFonts.push(next());
    else if (a === '--max-files') {
      const n = Number.parseInt(next(), 10);
      if (!Number.isFinite(n) || n < 1) throw new Error('--max-files must be a positive integer');
      args.maxFiles = n;
    } else if (a === '--list-rules') args.listRules = true;
    else if (a === '-h' || a === '--help') args.help = true;
    else if (a.startsWith('-')) throw new Error(`unknown option: ${a}`);
    else args.paths.push(a);
  }
  const known = new Set(RULES.map((r) => r.id));
  for (const id of args.ignore) if (!known.has(id)) throw new Error(`unknown rule id in --ignore: ${id}`);
  if (!args.paths.length) args.paths.push('.');
  return args;
}

function wantsFile(path, text) {
  const ext = extname(path).toLowerCase();
  if (/\.min\.\w+$/.test(path) || path.endsWith('.d.ts')) return false;
  if (MARKUP_EXT.has(ext) || STYLE_EXT.has(ext) || ['.jsx', '.tsx', '.mdx'].includes(ext)) return true;
  if (!SCRIPT_EXT.has(ext)) return false;
  return /tailwind\.config/.test(basename(path)) || /className\s*=|return\s*\(\s*</.test(text);
}

const SUPPORTED_EXT = new Set([...MARKUP_EXT, ...STYLE_EXT, ...SCRIPT_EXT]);

// Walks the given paths. Files named explicitly are marked so an unsupported one is reported,
// not silently ignored; inside folders, unsupported types are simply not collected.
export function collectFiles(paths, maxFiles) {
  const files = [];
  const skipped = [];
  const visit = (p, explicit) => {
    if (files.length >= maxFiles) return;
    const st = statSync(p);
    if (st.isDirectory()) {
      for (const entry of readdirSync(p).sort()) if (!SKIP_DIRS.has(entry)) visit(join(p, entry), false);
      return;
    }
    if (!st.isFile()) return;
    const supported = SUPPORTED_EXT.has(extname(p).toLowerCase());
    if (!supported) {
      if (explicit) skipped.push({ path: p, reason: 'not a supported file type' });
      return;
    }
    if (st.size > MAX_FILE_BYTES) skipped.push({ path: p, reason: `larger than ${MAX_FILE_BYTES} bytes` });
    else files.push({ path: p, explicit });
  };
  for (const p of paths) {
    if (!existsSync(p)) throw new Error(`no such file or folder: ${p}`);
    visit(p, true);
  }
  return { files, skipped };
}

// Text of every comment in a file: <!-- -->, /* */ (also JSX {/* */}) and // line comments.
function commentTexts(text) {
  const out = [];
  for (const b of findBlocks(text, /<!--/g, /-->/g)) out.push(text.slice(b.contentStart, b.contentEnd));
  for (const b of findBlocks(text, /\/\*/g, /\*\//g)) out.push(text.slice(b.contentStart, b.contentEnd));
  for (const m of text.matchAll(/(?:^|[^:\w])\/\/([^\n]{0,500})/g)) out.push(m[1]);
  return out;
}

// Waivers count only inside comments and only for the file they are written in.
function readDisables(doc) {
  const out = [];
  for (const comment of commentTexts(doc.text)) {
    for (const m of comment.matchAll(/slop-scan-disable\s+([a-z0-9-]+(?:\s*,\s*[a-z0-9-]+)*)(?:\s*:\s*([^\n*>]{0,300}))?/g)) {
      for (const id of m[1].split(',')) out.push({ rule: id.trim(), file: doc.path, reason: (m[2] ?? '').replace(/-+$/, '').trim() || 'no reason given' });
    }
  }
  return out;
}

// Scans in-memory sources: [{ path, text }]. Pure function, used by the CLI and the tests.
export function scanSources(sources, options = {}) {
  const skipped = [...(options.skipped ?? [])];
  const wanted = sources.filter((s) => {
    const ok = options.includeAll || wantsFile(s.path, s.text);
    if (!ok && s.explicit) skipped.push({ path: s.path, reason: 'no markup, styles or JSX found (or a minified/.d.ts file)' });
    return ok;
  });
  const docs = wanted.map((s) => extractDocument(s.path, s.text, extname(s.path).toLowerCase()));
  const ctx = buildContext(docs, { allowFonts: options.allowFonts ?? [] });
  const disables = docs.flatMap(readDisables);
  const ignore = options.ignore ?? new Set();
  const findings = [];
  const waived = [];
  const rules = {};
  for (const rule of RULES) {
    if (ignore.has(rule.id)) continue;
    const raw = docs.length ? rule.check(ctx) : [];
    const kept = [];
    for (const f of raw) {
      const waiver = disables.find((d) => d.rule === rule.id && d.file === f.file);
      if (waiver) waived.push({ rule: rule.id, file: f.file, line: f.line, reason: waiver.reason });
      else kept.push(f);
    }
    const penalty = Math.min(rule.cap, rule.weight * kept.length);
    rules[rule.id] = { count: kept.length, penalty };
    for (const f of kept) findings.push({ rule: rule.id, category: rule.category, severity: rule.severity, ...f, fix: rule.fix });
  }
  const penaltyOf = (cat) => RULES.filter((r) => r.category === cat).reduce((n, r) => n + (rules[r.id]?.penalty ?? 0), 0);
  const aiLook = penaltyOf('ai-look');
  const a11y = penaltyOf('accessibility');
  const score = Math.max(0, 100 - aiLook - a11y);
  const minScore = options.minScore ?? DEFAULT_MIN_SCORE;
  return {
    version: VERSION,
    score,
    minScore,
    pass: docs.length > 0 && score >= minScore,
    filesScanned: docs.length,
    skipped,
    penalties: { aiLook, accessibility: a11y },
    fontFamilies: [...ctx.fonts.keys()],
    rules,
    findings,
    waived,
    note: 'Static heuristic over source text. It does not render the page; verify in a browser.',
  };
}

function formatText(report, scannedLabel) {
  const lines = [];
  lines.push(`slop-scan ${report.version}  ${scannedLabel}`);
  lines.push(`score ${report.score}/100  ${report.pass ? 'PASS' : 'FAIL'} (min ${report.minScore})   ai-look -${report.penalties.aiLook}   accessibility -${report.penalties.accessibility}`);
  for (const category of ['ai-look', 'accessibility']) {
    const ids = RULES.filter((r) => r.category === category && report.rules[r.id]?.count).map((r) => r.id);
    if (!ids.length) continue;
    lines.push('', category === 'ai-look' ? 'AI-look tells' : 'Accessibility');
    for (const id of ids) {
      const rule = RULES.find((r) => r.id === id);
      const hits = report.findings.filter((f) => f.rule === id);
      lines.push(`  ${rule.severity.padEnd(6)} ${id} (x${hits.length}, -${report.rules[id].penalty})`);
      for (const f of hits.slice(0, LOCATIONS_PER_RULE)) lines.push(`         ${f.file}:${f.line}  ${f.message}`);
      if (hits.length > LOCATIONS_PER_RULE) lines.push(`         ... ${hits.length - LOCATIONS_PER_RULE} more`);
      lines.push(`         fix: ${rule.fix}`);
    }
  }
  if (!report.findings.length) lines.push('', 'No findings.');
  lines.push('', `Font families found: ${report.fontFamilies.join(', ') || 'none'}`);
  for (const s of report.waived) lines.push(`Waived: ${s.rule} in ${s.file}:${s.line} (${s.reason})`);
  for (const s of report.skipped) lines.push(`Skipped: ${s.path} (${s.reason})`);
  lines.push('', report.note);
  return lines.join('\n');
}

function listRules() {
  return RULES.map((r) => `${r.id.padEnd(20)} ${r.category.padEnd(14)} -${r.weight} each, max -${r.cap}   ${r.title}`).join('\n');
}

function main(argv) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (err) {
    console.error(`slop-scan: ${err.message}\nRun with --help for usage.`);
    return 1;
  }
  if (args.help) { console.log(HELP); return 0; }
  if (args.listRules) { console.log(listRules()); return 0; }
  let sources;
  let skipped;
  const shown = (p) => relative(process.cwd(), p) || basename(p);
  try {
    const collected = collectFiles(args.paths.map((p) => resolve(p)), args.maxFiles);
    sources = collected.files.map((f) => ({ path: shown(f.path), explicit: f.explicit, text: readFileSync(f.path, 'utf8') }));
    skipped = collected.skipped.map((s) => ({ ...s, path: shown(s.path) }));
  } catch (err) {
    console.error(`slop-scan: ${err.message}`);
    return 1;
  }
  const report = scanSources(sources, { minScore: args.minScore, ignore: args.ignore, allowFonts: args.allowFonts, skipped });
  for (const s of report.skipped) console.error(`slop-scan: skipped ${s.path}: ${s.reason}`);
  if (args.json) console.log(JSON.stringify(report, null, 2));
  else console.log(formatText(report, `${args.paths.join(' ')} (${report.filesScanned} file${report.filesScanned === 1 ? '' : 's'})`));
  if (report.filesScanned === 0) {
    console.error('slop-scan: no supported file was scanned, so there is no score to trust.');
    return 1;
  }
  return report.pass ? 0 : 2;
}

function invokedDirectly() {
  try {
    return Boolean(process.argv[1]) && realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (invokedDirectly()) {
  process.exitCode = main(process.argv.slice(2));
}
