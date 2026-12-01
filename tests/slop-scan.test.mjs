// Unit and CLI tests for skills/design-direction/scripts/slop-scan.mjs.  Run: node --test tests/
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanSources, parseArgs, RULES } from '../skills/design-direction/scripts/slop-scan.mjs';
import { parseColor, contrastRatio, isPurpleish, toHex } from '../skills/design-direction/scripts/lib/color.mjs';
import { tailwindColor } from '../skills/design-direction/scripts/lib/tailwind.mjs';
import { parseCss, lineIndex } from '../skills/design-direction/scripts/lib/parse.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, '..', 'skills', 'design-direction', 'scripts', 'slop-scan.mjs');
const fixture = (name) => ({ path: name, text: readFileSync(join(HERE, 'fixtures', name), 'utf8') });
const scan = (path, text, opts) => scanSources([{ path, text }], opts);
const ids = (report) => Object.entries(report.rules).filter(([, v]) => v.count).map(([k]) => k);
const html = (body, head = '') => `<!DOCTYPE html><html lang="en"><head><meta name="viewport" content="width=device-width"><style>body{font-family:'Fraunces',serif}${head}</style></head><body>${body}</body></html>`;

describe('color', () => {
  test('parses hex, rgb, hsl, oklch and named colors', () => {
    assert.equal(toHex(parseColor('#fff')), '#ffffff');
    assert.equal(toHex(parseColor('rgb(255 0 0)')), '#ff0000');
    assert.equal(toHex(parseColor('rgba(0, 128, 0, 0.5)')), '#008000');
    assert.equal(parseColor('rgba(0, 128, 0, 0.5)').a, 0.5);
    assert.equal(toHex(parseColor('hsl(0, 100%, 50%)')), '#ff0000');
    assert.equal(toHex(parseColor('oklch(100% 0 0)')), '#ffffff');
    assert.equal(toHex(parseColor('rebeccapurple')), '#663399');
    assert.equal(parseColor('var(--x)'), null);
    assert.equal(parseColor('#12'), null);
  });

  test('computes WCAG contrast ratios', () => {
    assert.equal(contrastRatio(parseColor('#000'), parseColor('#fff')).toFixed(1), '21.0');
    assert.equal(contrastRatio(parseColor('#777'), parseColor('#fff')).toFixed(2), '4.48');
    assert.equal(contrastRatio(parseColor('#fff'), parseColor('#fff')).toFixed(1), '1.0');
  });

  test('flags the indigo-violet-purple band and nothing else', () => {
    for (const c of ['#6366f1', '#8b5cf6', '#a855f7', '#7c3aed', '#c4b5fd', 'rebeccapurple']) assert.ok(isPurpleish(parseColor(c)), c);
    for (const c of ['#3b82f6', '#ec4899', '#b4441f', '#808080', '#ffffff', '#0f172a']) assert.ok(!isPurpleish(parseColor(c)), c);
  });

  test('resolves Tailwind color classes, opacity and arbitrary values', () => {
    assert.ok(isPurpleish(tailwindColor('indigo-500')));
    assert.equal(tailwindColor('white/50').a, 0.5);
    assert.equal(toHex(tailwindColor('[#123456]')), '#123456');
    assert.equal(tailwindColor('lg'), null);
    const ratio = contrastRatio(tailwindColor('gray-400'), tailwindColor('white'));
    assert.ok(ratio < 3 && ratio > 2, `gray-400 on white was ${ratio}`);
  });
});

describe('css parsing', () => {
  test('reads nested at-rules, strips comments and keeps offsets', () => {
    const css = '/* a { color: red } */\n.a { color: #111; }\n@media (min-width: 1px) {\n  .b { color: #222 }\n}';
    const blocks = parseCss(css);
    assert.deepEqual(blocks.map((b) => b.selector), ['.a', '.b']);
    assert.deepEqual(blocks[1].atRules, ['@media (min-width: 1px)']);
    assert.equal(lineIndex(css)(blocks[1].offset), 4);
  });
});

describe('fixtures', () => {
  test('sloppy.html scores low and names the classic tells', () => {
    const r = scanSources([fixture('sloppy.html')]);
    assert.ok(r.score < 30, `score ${r.score}`);
    assert.equal(r.pass, false);
    for (const id of ['purple-gradient', 'gradient-text', 'default-type', 'emoji-icons', 'template-layout', 'cliche-copy',
      'unsourced-claims', 'placeholder-copy', 'unreadable-contrast', 'img-alt', 'focus-visible', 'reduced-motion', 'form-label', 'button-name']) {
      assert.ok(ids(r).includes(id), `missing ${id}`);
    }
  });

  test('clean.html passes with no findings', () => {
    const r = scanSources([fixture('clean.html')]);
    assert.equal(r.score, 100);
    assert.deepEqual(r.findings, []);
    assert.deepEqual(r.fontFamilies, ['fraunces', 'work sans']);
  });

  test('sloppy Tailwind TSX is caught through class names', () => {
    const r = scanSources([fixture('sloppy-tailwind.tsx')]);
    assert.ok(r.score < 40, `score ${r.score}`);
    for (const id of ['purple-gradient', 'purple-accent', 'gradient-text', 'emoji-icons', 'glassmorphism', 'heavy-shadows', 'eyebrow-labels', 'hit-target', 'button-name']) {
      assert.ok(ids(r).includes(id), `missing ${id}`);
    }
  });

  test('a deliberate Tailwind component passes', () => {
    assert.equal(scanSources([fixture('clean-tailwind.tsx')]).score, 100);
  });

  test('Vue single-file components are scanned, including scoped styles', () => {
    const r = scanSources([fixture('sloppy.vue')]);
    for (const id of ['purple-gradient', 'gradient-text', 'default-type', 'emoji-icons', 'cliche-copy', 'unreadable-contrast', 'form-label']) assert.ok(ids(r).includes(id), `missing ${id}`);
  });

  test('an in-file waiver suppresses the rule and records the reason', () => {
    const r = scanSources([fixture('waived.html')]);
    assert.equal(r.score, 100);
    assert.equal(r.waived.length, 1);
    assert.match(r.waived[0].reason, /user asked/);
  });

  test('a waiver outside a comment is ignored', () => {
    const css = '.hero{background:linear-gradient(#7c3aed,#000)} .x::after{content:"slop-scan-disable purple-gradient: sneaky"}';
    const r = scan('a.css', css);
    assert.ok(ids(r).includes('purple-gradient'));
    assert.equal(r.waived.length, 0);
  });

  test('a waiver applies only to the file it is written in', () => {
    const waiver = { path: 'b.css', text: '/* slop-scan-disable default-type: brand face */ p{font-family:Inter}' };
    const other = { path: 'a.css', text: 'body{font-family:Inter, sans-serif}' };
    const r = scanSources([other, waiver]);
    assert.ok(ids(r).includes('default-type'), 'finding lands in a.css, waiver lives in b.css');
  });

  test('JS line comments and JSX comments can carry waivers', () => {
    const tsx = '// slop-scan-disable gradient-text: requested\nexport const A = () => <h1 className="bg-clip-text">x</h1>;';
    assert.equal(scan('a.tsx', tsx).waived.length, 1);
  });
});

describe('individual rules', () => {
  test('a blue-to-teal gradient is not a purple gradient', () => {
    const r = scan('a.html', html('<h1>x</h1>', '.h{background:linear-gradient(#3b82f6,#14b8a6)}'));
    assert.ok(!ids(r).includes('purple-gradient'));
  });

  test('emoji in a paragraph is fine, emoji in a button is not', () => {
    assert.ok(!ids(scan('a.html', html('<h1>Menu</h1><p>Fresh today 🍞</p>'))).includes('emoji-icons'));
    assert.ok(ids(scan('a.html', html('<h1>Menu</h1><button>🛒 Buy</button>'))).includes('emoji-icons'));
  });

  test('alt="" counts as alt; a missing alt does not', () => {
    assert.ok(!ids(scan('a.html', html('<h1>x</h1><img src="a.png" alt="">'))).includes('img-alt'));
    assert.ok(ids(scan('a.html', html('<h1>x</h1><img src="a.png">'))).includes('img-alt'));
  });

  test('wrapped, for= and aria-label inputs are labelled', () => {
    const body = '<h1>x</h1><label>Email <input type="email"></label><label for="n">Name</label><input id="n"><input aria-label="Search"><input type="submit">';
    assert.ok(!ids(scan('a.html', html(body))).includes('form-label'));
    assert.ok(ids(scan('a.html', html('<h1>x</h1><input placeholder="Email">'))).includes('form-label'));
  });

  test('outline: none is fine when :focus-visible restores a ring', () => {
    const removed = '.b{outline:none}';
    assert.ok(ids(scan('a.html', html('<h1>x</h1>', removed))).includes('focus-visible'));
    assert.ok(!ids(scan('a.html', html('<h1>x</h1>', `${removed} .b:focus-visible{outline:2px solid #000}`))).includes('focus-visible'));
  });

  test('animations need a reduced-motion guard', () => {
    const anim = '@keyframes spin{to{transform:rotate(1turn)}} .s{animation:spin 1s linear infinite}';
    assert.ok(ids(scan('a.html', html('<h1>x</h1>', anim))).includes('reduced-motion'));
    assert.ok(!ids(scan('a.html', html('<h1>x</h1>', `@media (prefers-reduced-motion: no-preference){${anim}}`))).includes('reduced-motion'));
  });

  test('template-layout needs three skeleton signals, not one', () => {
    assert.ok(!ids(scan('a.html', html('<h1>x</h1><div class="grid-cols-3"></div>'))).includes('template-layout'));
    const kit = '<div class="text-center"><h1>x</h1></div><div class="grid md:grid-cols-3"></div><h2>Testimonials</h2><h2>Ready to get started?</h2>';
    assert.ok(ids(scan('a.html', html(kit))).includes('template-layout'));
  });

  test('counts font families; mono and system stacks do not count', () => {
    const fonts = 'h1{font-family:"Fraunces"} p{font-family:"Lora"} .a{font-family:"Oswald"} .b{font-family:"Raleway"} code{font-family:"JetBrains Mono"}';
    const r = scan('a.css', fonts);
    assert.ok(ids(r).includes('too-many-fonts'));
    assert.ok(!ids(scan('a.css', 'h1{font-family:"Fraunces"} p{font-family:system-ui, sans-serif} code{font-family:"JetBrains Mono"}')).includes('too-many-fonts'));
  });

  test('--allow-font turns a brand default into a deliberate choice', () => {
    const css = 'body{font-family:Inter, sans-serif}';
    assert.ok(ids(scan('a.css', css)).includes('default-type'));
    assert.ok(!ids(scan('a.css', css, { allowFonts: ['Inter'] })).includes('default-type'));
  });

  test('exact contrast pairs report the ratio', () => {
    const r = scan('a.css', '.x{color:#999;background:#fff}');
    const f = r.findings.find((x) => x.rule === 'unreadable-contrast');
    assert.match(f.message, /2\.85:1, needs 4\.5:1/);
    const mid = scan('a.css', '.x{color:#888;background:#fff}');
    assert.match(mid.findings.find((x) => x.rule === 'low-contrast').message, /3\.54:1/);
  });

  test('text below 3:1 costs far more than a near miss', () => {
    const severe = scan('a.css', '.x{color:#ccc;background:#fff}');
    const near = scan('a.css', '.x{color:#777;background:#fff}');
    assert.equal(severe.rules['unreadable-contrast'].count, 1);
    assert.equal(severe.rules['low-contrast'].count, 0);
    assert.ok(severe.rules['unreadable-contrast'].penalty >= 3 * near.rules['low-contrast'].penalty);
  });

  test('Portuguese and Spanish stock phrases and invented counts are caught', () => {
    const page = html('<h1>Barbearia</h1><p>Leve seu negócio ao próximo nível. Lleva tu negocio al siguiente nivel. Soluções inovadoras.</p><p>+3 mil clientes, 5k+ pacientes</p><p>⭐⭐⭐⭐⭐</p>');
    const r = scan('a.html', page);
    assert.ok(r.rules['cliche-copy'].count >= 3);
    assert.ok(r.rules['unsourced-claims'].count >= 3);
    assert.ok(!ids(scan('a.html', html('<h1>Barbearia</h1><p>Atendemos 3 clientes por hora.</p>'))).includes('unsourced-claims'));
    assert.ok(!ids(scan('a.css', '.x{color:#595959;background:#fff}')).includes('low-contrast'));
  });

  test('large text uses the 3:1 threshold', () => {
    assert.ok(!ids(scan('a.css', '.x{color:#888;background:#fff;font-size:32px}')).includes('low-contrast'));
    assert.ok(ids(scan('a.css', '.x{color:#888;background:#fff;font-size:14px}')).includes('low-contrast'));
  });

  test('CSS variables are resolved before checks', () => {
    const r = scan('a.css', ':root{--brand:#7c3aed;--ink:#c4b5fd} .hero{background:linear-gradient(var(--brand),#000)} .b{color:var(--ink);background:var(--brand)}');
    assert.ok(ids(r).includes('purple-gradient'));
    assert.ok(ids(r).includes('low-contrast'));
  });

  test('heading skips and duplicate h1 are reported', () => {
    const r = scan('a.html', html('<h1>a</h1><h1>b</h1><h4>c</h4>'));
    assert.equal(r.rules['heading-order'].count, 2);
  });

  test('cliche phrases and unsourced numbers are found in visible text only', () => {
    assert.ok(ids(scan('a.html', html('<h1>Supercharge your mornings</h1>'))).includes('cliche-copy'));
    assert.ok(!ids(scan('a.html', html('<h1>Bread</h1><!-- supercharge -->'))).includes('cliche-copy'));
    assert.ok(ids(scan('a.html', html('<h1>x</h1><p>Trusted by 2,000+ bakers</p>'))).includes('unsourced-claims'));
  });

  test('the --ignore option drops a rule entirely', () => {
    const r = scanSources([fixture('sloppy.html')], { ignore: new Set(['purple-gradient']) });
    assert.equal(r.rules['purple-gradient'], undefined);
  });

  test('penalties are capped per rule and the score never goes below 0', () => {
    const many = Array.from({ length: 30 }, () => '<img src="x.png">').join('');
    const r = scan('a.html', html(`<h1>x</h1>${many}`));
    assert.equal(r.rules['img-alt'].count, 30);
    assert.equal(r.rules['img-alt'].penalty, RULES.find((x) => x.id === 'img-alt').cap);
    assert.ok(scanSources([fixture('sloppy.html')]).score >= 0);
  });

  test('translucent surfaces are composited over the page background, not white', () => {
    const dark = 'body{background:#0b0d10;color:#e6e8eb} .chip{background:rgba(94,234,212,0.1);color:#5eead4}';
    assert.ok(!ids(scan('a.html', html('<h1>x</h1>', dark))).includes('low-contrast'));
  });

  test('code samples are not read as marketing copy', () => {
    assert.ok(!ids(scan('a.html', html('<h1>x</h1><pre><code>packages/@acme/web</code></pre>'))).includes('placeholder-copy'));
  });

  test('plain .ts files without JSX are skipped', () => {
    assert.equal(scan('util.ts', 'export const add = (a: number, b: number) => a + b;').filesScanned, 0);
  });
});

describe('hostile input', () => {
  const MB = 1_000_000;
  // Shared CI runners are several times slower than a laptop; CI raises this limit.
  const LIMIT_MS = Number(process.env.HOSTILE_TIME_LIMIT_MS) || 2000;
  const inputs = {
    'one huge minified line': '.a{color:#999;background:#fff;border-radius:24px}'.repeat(MB / 48),
    'many short lines': '<div class="rounded-2xl shadow-xl text-gray-400">x</div>\n'.repeat(MB / 56),
    'unclosed tags': '<a href="#" '.repeat(MB / 12),
    'attributes with no end': `<div ${'a=b '.repeat(MB / 4)}`,
    'unclosed elements': '<button>'.repeat(MB / 8),
    'nested braces': '<div class={'.repeat(MB / 12),
    'unclosed comments': '<!--/*'.repeat(MB / 6),
    'unclosed scripts and styles': '<script><style>'.repeat(MB / 15),
    'color functions': 'color: rgb(var(--a, rgb('.repeat(MB / 24),
    'long word runs': `class="${'a'.repeat(MB)}"`,
    'many inputs': '<label><input>'.repeat(MB / 14),
    'many eyebrows': '.e{text-transform:uppercase;letter-spacing:.2em}'.repeat(MB / 48),
    'font imports': 'import { Inter '.repeat(MB / 16) + 'fontFamily: { a: ['.repeat(MB / 20),
  };
  for (const [name, text] of Object.entries(inputs)) {
    test(`1 MB of ${name} scans within the time limit for every file type`, () => {
      for (const ext of ['html', 'css', 'tsx', 'vue']) {
        const t0 = performance.now();
        const r = scanSources([{ path: `x.${ext}`, text }], { includeAll: true });
        const ms = performance.now() - t0;
        assert.ok(ms < LIMIT_MS, `${ext}: ${ms.toFixed(0)} ms (limit ${LIMIT_MS})`);
        assert.ok(r.score >= 0 && r.score <= 100);
      }
    });
  }
});

describe('argument parsing', () => {
  test('rejects bad values', () => {
    assert.throws(() => parseArgs(['--min-score', '120']), /0 to 100/);
    assert.throws(() => parseArgs(['--ignore', 'nope']), /unknown rule/);
    assert.throws(() => parseArgs(['--wat']), /unknown option/);
    assert.throws(() => parseArgs(['--min-score']), /needs a value/);
  });
  test('defaults to the current folder', () => {
    assert.deepEqual(parseArgs([]).paths, ['.']);
  });
});

describe('cli', () => {
  const run = (args, cwd) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: cwd ?? HERE, encoding: 'utf8' });

  test('exit 0 on a clean file, 2 on a sloppy one, 1 on errors', () => {
    assert.equal(run(['fixtures/clean.html']).status, 0);
    assert.equal(run(['fixtures/sloppy.html']).status, 2);
    assert.equal(run(['fixtures/sloppy.html', '--min-score', '0']).status, 0);
    assert.equal(run(['does-not-exist.html']).status, 1);
    assert.equal(run(['--bogus']).status, 1);
  });

  test('--json prints a parseable report', () => {
    const r = run(['fixtures/sloppy.html', '--json']);
    const report = JSON.parse(r.stdout);
    assert.equal(typeof report.score, 'number');
    assert.ok(Array.isArray(report.findings) && report.findings.length > 10);
    assert.ok(report.findings.every((f) => f.file && f.line >= 1 && f.rule && f.fix));
  });

  test('--help and --list-rules exit 0', () => {
    assert.match(run(['--help']).stdout, /Exit codes/);
    const list = run(['--list-rules']).stdout;
    for (const rule of RULES) assert.ok(list.includes(rule.id));
  });

  test('an unsupported or oversized file is reported as skipped and exits 1 when nothing was scanned', () => {
    const dir = mkdtempSync(join(tmpdir(), 'slop-scan-skip-'));
    writeFileSync(join(dir, 'notes.txt'), 'hello');
    writeFileSync(join(dir, 'huge.html'), `<p>${'x'.repeat(1_600_000)}</p>`);
    const txt = run(['notes.txt', '--json'], dir);
    assert.equal(txt.status, 1);
    assert.match(txt.stderr, /skipped notes\.txt/);
    assert.equal(JSON.parse(txt.stdout).skipped[0].path, 'notes.txt');
    const big = run(['huge.html', '--json'], dir);
    assert.equal(big.status, 1);
    const report = JSON.parse(big.stdout);
    assert.equal(report.filesScanned, 0);
    assert.equal(report.pass, false);
    assert.match(report.skipped[0].reason, /larger than/);
    const both = run(['huge.html', 'notes.txt'], dir);
    assert.match(both.stdout, /Skipped: huge\.html/);
  });

  test('a folder walk reports oversized supported files but not unrelated file types', () => {
    const dir = mkdtempSync(join(tmpdir(), 'slop-scan-walk-'));
    writeFileSync(join(dir, 'index.html'), readFileSync(join(HERE, 'fixtures', 'clean.html')));
    writeFileSync(join(dir, 'README.md'), '# hi');
    writeFileSync(join(dir, 'big.css'), `a{color:#000}${' '.repeat(1_600_000)}`);
    const r = run(['.', '--json'], dir);
    assert.equal(r.status, 0);
    const report = JSON.parse(r.stdout);
    assert.deepEqual(report.skipped.map((s) => s.path), ['big.css']);
  });

  test('an empty folder exits 1 with nothing scanned', () => {
    const dir = mkdtempSync(join(tmpdir(), 'slop-scan-empty-'));
    const r = run(['.', '--json'], dir);
    assert.equal(r.status, 1);
    assert.equal(JSON.parse(r.stdout).filesScanned, 0);
    assert.match(r.stderr, /no supported file was scanned/);
  });

  test('walks folders and skips node_modules', () => {
    const dir = mkdtempSync(join(tmpdir(), 'slop-scan-'));
    mkdirSync(join(dir, 'node_modules', 'pkg'), { recursive: true });
    writeFileSync(join(dir, 'node_modules', 'pkg', 'bad.html'), readFileSync(join(HERE, 'fixtures', 'sloppy.html')));
    writeFileSync(join(dir, 'index.html'), readFileSync(join(HERE, 'fixtures', 'clean.html')));
    const report = JSON.parse(run(['.', '--json'], dir).stdout);
    assert.equal(report.filesScanned, 1);
    assert.equal(report.score, 100);
  });
});
