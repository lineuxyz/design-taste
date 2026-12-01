#!/usr/bin/env node
// Eval helper: counts lines of FILE that do not appear in ORIGINAL (a rough "how much changed").
//   node evals/checks/diff-lines.mjs ORIGINAL FILE --max N
// Exit 0 when the number of new or changed lines is <= N, 1 otherwise. Prints a JSON summary.
import { readFileSync } from 'node:fs';

const [original, file, flag, maxRaw] = process.argv.slice(2);
if (!original || !file || flag !== '--max' || !Number.isFinite(Number(maxRaw))) {
  console.error('usage: diff-lines.mjs ORIGINAL FILE --max N');
  process.exit(2);
}
const norm = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean);
const before = new Set(norm(readFileSync(original, 'utf8')));
const after = norm(readFileSync(file, 'utf8'));
const changed = after.filter((l) => !before.has(l)).length;
const max = Number(maxRaw);
console.log(JSON.stringify({ changed, max, pass: changed <= max }));
process.exit(changed <= max ? 0 : 1);
