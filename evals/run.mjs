#!/usr/bin/env node
// A/B benchmark runner for agent skills, driven by the Claude Code CLI (`claude -p`).
// Zero dependencies. Node >= 18.
//
// Each case runs in two arms:
//   baseline  - neutral system prompt only
//   skill     - same neutral prompt + the skill (injected or installed, see --mode)
// and records real token usage, cost, latency and pass/fail of every check.
//
// Usage:
//   node evals/run.mjs [--cases evals/cases.json] [--model haiku] [--reps 3]
//                      [--concurrency 4] [--mode inject|installed] [--only id1,id2]
//                      [--out evals/results] [--budget-usd 10] [--dry-run]
//
// Extensions in this pack (backward compatible with the shared kit):
//   - cases.json may list "skills": ["a", "b"] to inject/install several skills of the pack
//     ("skill" stays the primary name used in reports).
//   - check type "command": runs argv (no shell) in the case's working directory.
//       { "type": "command", "argv": ["node", "{repo}/skills/x/scripts/y.mjs", "--json", "index.html"],
//         "exit_code": 0 }                       pass on that exit code (default 0), or
//         "json_path": "score", "min": 70        parse stdout as JSON and compare a number.
//     {repo} and {cwd} are replaced in every argv item.
//   - every finished trial is appended to <out>/<stamp>.partial.jsonl; --resume <that file>
//     reuses those trials and runs only the missing ones (useful when a long run is killed).
//   - judge checks may set "file": "index.html" to grade that file's contents instead of the
//     final chat answer, and "with_answer": true to show both.

import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync, existsSync, readdirSync, appendFileSync } from 'node:fs';
import { tmpdir, homedir, userInfo } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '..');
const NEUTRAL_SYSTEM_PROMPT =
  'You are a capable AI assistant working for a software developer. Follow the user request.';
const JUDGE_SYSTEM_PROMPT =
  'You are a strict, impartial grader. You only output a single JSON object, nothing else.';
const DEFAULT_TIMEOUT_MS = 6 * 60 * 1000;
const JUDGE_MODEL = process.env.SKILL_EVAL_JUDGE_MODEL || 'haiku';
// Bump when the runner's behavior changes; recorded in every result file.
// 2: sandboxed agentic runs (acceptEdits + OS sandbox + no auto-memory), command checks, file judges.
// 3: command checks run with a scrubbed environment; is_error results count as errors.
// 4: the sandbox must be available (failIfUnavailable), or agentic trials fail.
const RUNNER_VERSION = 4;
// Agentic runs: OS sandbox for Bash, edits accepted only inside the temp cwd, no auto-memory.
const SANDBOX_SETTINGS = { sandbox: { enabled: true, failIfUnavailable: true, autoAllowBashIfSandboxed: true }, autoMemoryEnabled: false };

// ---------- args ----------
function parseArgs(argv) {
  const args = {
    cases: join(HERE, 'cases.json'),
    model: 'haiku',
    reps: 3,
    concurrency: 4,
    mode: 'inject',
    only: null,
    out: join(HERE, 'results'),
    budgetUsd: 10,
    dryRun: false,
    resume: null,
  };
  for (let i = 2; i < argv.length; i++) {
    const key = argv[i];
    const next = () => {
      const value = argv[++i];
      if (value === undefined) throw new Error(`Missing value for ${key}`);
      return value;
    };
    if (key === '--cases') args.cases = resolve(next());
    else if (key === '--model') args.model = next();
    else if (key === '--reps') args.reps = toPositiveInt(next(), key);
    else if (key === '--concurrency') args.concurrency = toPositiveInt(next(), key);
    else if (key === '--mode') args.mode = next();
    else if (key === '--only') args.only = next().split(',').map((s) => s.trim());
    else if (key === '--out') args.out = resolve(next());
    else if (key === '--budget-usd') args.budgetUsd = Number(next());
    else if (key === '--dry-run') args.dryRun = true;
    else if (key === '--resume') args.resume = resolve(next());
    else throw new Error(`Unknown argument: ${key}`);
  }
  if (!['inject', 'installed'].includes(args.mode)) throw new Error('--mode must be inject or installed');
  if (!Number.isFinite(args.budgetUsd) || args.budgetUsd <= 0) throw new Error('--budget-usd must be a positive number');
  return args;
}

function toPositiveInt(value, name) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n) || n < 1) throw new Error(`${name} must be a positive integer`);
  return n;
}

// ---------- suite loading ----------
function loadSuite(path) {
  const suite = JSON.parse(readFileSync(path, 'utf8'));
  if (!suite.skill || !Array.isArray(suite.cases)) {
    throw new Error('cases.json must have { "skill": "<skill-dir-name>", "cases": [...] }');
  }
  if (!/^[a-z0-9-]+$/.test(suite.skill)) throw new Error('skill name must be lowercase letters, digits and hyphens');
  const skillNames = Array.isArray(suite.skills) && suite.skills.length ? suite.skills : [suite.skill];
  if (!skillNames.includes(suite.skill)) throw new Error('"skills" must include the primary "skill"');
  const skillDirs = skillNames.map((name) => {
    if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`bad skill name: ${name}`);
    const dir = join(REPO, 'skills', name);
    if (!existsSync(join(dir, 'SKILL.md'))) throw new Error(`No SKILL.md in ${dir}`);
    return { name, dir };
  });
  const skillDir = join(REPO, 'skills', suite.skill);
  const ids = new Set();
  for (const c of suite.cases) {
    if (!c.id || !c.prompt || !Array.isArray(c.checks)) {
      throw new Error(`Case is missing id/prompt/checks: ${JSON.stringify(c).slice(0, 120)}`);
    }
    if (ids.has(c.id)) throw new Error(`Duplicate case id: ${c.id}`);
    ids.add(c.id);
  }
  return { ...suite, skillDir, skillDirs };
}

// Inject mode: SKILL.md plus every .md under references/ (what an agent reads once the skill triggers).
function buildInjectedSkillText(skillDir, includeReferences) {
  const parts = [readFileSync(join(skillDir, 'SKILL.md'), 'utf8')];
  const refDir = join(skillDir, 'references');
  if (includeReferences && existsSync(refDir)) {
    for (const f of readdirSync(refDir).sort()) {
      if (f.endsWith('.md')) parts.push(`\n\n<!-- references/${f} -->\n` + readFileSync(join(refDir, f), 'utf8'));
    }
  }
  return parts.join('');
}

// ---------- claude process ----------
function runClaude({ prompt, model, cwd, systemPrompt, appendSystemPrompt, tools, maxTurns, timeoutMs }) {
  const args = ['-p', prompt, '--model', model, '--output-format', 'stream-json', '--verbose',
    '--no-session-persistence', '--strict-mcp-config', '--setting-sources', 'project'];
  if (systemPrompt) args.push('--system-prompt', systemPrompt);
  if (appendSystemPrompt) args.push('--append-system-prompt', appendSystemPrompt);
  args.push('--tools', tools ?? '');
  args.push('--settings', JSON.stringify(SANDBOX_SETTINGS));
  // Agentic cases run inside a throwaway temp directory: edits there are accepted, writes
  // elsewhere are denied, and Bash runs inside the OS sandbox.
  if (tools) args.push('--permission-mode', 'acceptEdits');
  if (maxTurns) args.push('--max-turns', String(maxTurns));

  return new Promise((resolvePromise) => {
    const started = Date.now();
    const child = spawn('claude', args, { cwd, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs ?? DEFAULT_TIMEOUT_MS);
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('close', (code) => {
      clearTimeout(timer);
      resolvePromise(parseStream(stdout, stderr, code, Date.now() - started));
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolvePromise({ error: `spawn failed: ${err.message}`, durationMs: Date.now() - started, toolUses: [] });
    });
  });
}

function parseStream(stdout, stderr, code, durationMs) {
  const toolUses = [];
  let final = null;
  for (const line of stdout.split('\n')) {
    if (!line.trim()) continue;
    let ev;
    try { ev = JSON.parse(line); } catch { continue; }
    if (ev.type === 'assistant' && Array.isArray(ev.message?.content)) {
      for (const block of ev.message.content) {
        if (block.type === 'tool_use') toolUses.push({ name: block.name, input: block.input });
      }
    }
    if (ev.type === 'result') final = ev;
  }
  if (!final) return { error: `no result event (exit ${code}): ${stderr.slice(0, 400)}`, durationMs, toolUses };
  if (final.is_error) return { error: `claude error: ${String(final.result ?? '').slice(0, 300)}`, durationMs, toolUses };
  const u = final.usage ?? {};
  return {
    text: final.result ?? '',
    isError: Boolean(final.is_error),
    costUsd: final.total_cost_usd ?? 0,
    numTurns: final.num_turns ?? 0,
    outputTokens: u.output_tokens ?? 0,
    inputTokens: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
    durationMs,
    toolUses,
  };
}

// ---------- checks ----------
const wordCount = (s) => (s.trim().match(/\S+/g) ?? []).length;

async function runCheck(check, run, cwd, casePrompt) {
  const text = run.text ?? '';
  switch (check.type) {
    case 'regex':
      return { pass: new RegExp(check.pattern, check.flags ?? 'i').test(text) };
    case 'not_regex':
      return { pass: !new RegExp(check.pattern, check.flags ?? 'i').test(text) };
    case 'max_words': {
      const n = wordCount(text);
      return { pass: n <= check.value, detail: `${n} words` };
    }
    case 'min_words': {
      const n = wordCount(text);
      return { pass: n >= check.value, detail: `${n} words` };
    }
    case 'tool_used': {
      const count = run.toolUses.filter((t) => new RegExp(check.name).test(t.name)).length;
      const min = check.min ?? 1;
      const max = check.max ?? Infinity;
      return { pass: count >= min && count <= max, detail: `${count} calls` };
    }
    case 'file_exists':
      return { pass: existsSync(join(cwd, check.path)) };
    case 'file_regex': {
      const p = join(cwd, check.path);
      if (!existsSync(p)) return { pass: false, detail: 'missing file' };
      return { pass: new RegExp(check.pattern, check.flags ?? 'i').test(readFileSync(p, 'utf8')) };
    }
    case 'command':
      return commandCheck(check, cwd);
    case 'judge': {
      if (!check.file) return judge(check, text, casePrompt);
      const p = join(cwd, check.file);
      if (!existsSync(p)) return { pass: false, detail: `missing file ${check.file}` };
      const body = readFileSync(p, 'utf8').slice(0, JUDGE_FILE_MAX_CHARS);
      const graded = check.with_answer ? `FILE ${check.file}:\n${body}\n\nFINAL CHAT ANSWER:\n${text}` : `FILE ${check.file}:\n${body}`;
      return judge(check, graded, casePrompt);
    }
    default:
      return { pass: false, detail: `unknown check type ${check.type}` };
  }
}

const JUDGE_FILE_MAX_CHARS = 60000;
const COMMAND_TIMEOUT_MS = 60000;

function getPath(obj, path) {
  return String(path).split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

// Runs a deterministic script in the case directory (no shell, fixed argv).
function commandCheck(check, cwd) {
  if (!Array.isArray(check.argv) || !check.argv.length) return { pass: false, detail: 'command check needs argv' };
  const argv = check.argv.map((a) => String(a).replaceAll('{repo}', REPO).replaceAll('{cwd}', cwd));
  // Checks run trusted scripts from this repo that only READ the trial's files as data. The
  // environment is scrubbed so no API keys or tokens reach the subprocess.
  const env = { PATH: process.env.PATH ?? '', LANG: 'C' };
  const res = spawnSync(argv[0], argv.slice(1), { cwd, env, encoding: 'utf8', timeout: check.timeout_ms ?? COMMAND_TIMEOUT_MS });
  if (res.error) return { pass: false, detail: `command failed: ${res.error.message}` };
  if (check.json_path) {
    let value;
    try { value = getPath(JSON.parse(res.stdout), check.json_path); } catch { return { pass: false, detail: `non-JSON output (exit ${res.status})` }; }
    const n = Number(value);
    const okMin = check.min === undefined || n >= check.min;
    const okMax = check.max === undefined || n <= check.max;
    return { pass: Number.isFinite(n) && okMin && okMax, detail: `${check.json_path}=${value}`, value: n };
  }
  const want = check.exit_code ?? 0;
  return { pass: res.status === want, detail: `exit ${res.status}` };
}

async function judge(check, answer, casePrompt) {
  const rubricPrompt = [
    'Grade the ANSWER against the CRITERION. Be strict and literal.',
    `TASK GIVEN TO THE ASSISTANT:\n<<<\n${casePrompt}\n>>>`,
    `ANSWER:\n<<<\n${answer}\n>>>`,
    `CRITERION: ${check.criterion}`,
    'Respond with JSON only: {"pass": true|false, "reason": "<one short sentence>"}',
  ].join('\n\n');
  const res = await runClaude({ prompt: rubricPrompt, model: JUDGE_MODEL, cwd: tmpdir(), systemPrompt: JUDGE_SYSTEM_PROMPT });
  if (res.error) return { pass: false, detail: `judge error: ${res.error}`, judgeCostUsd: 0 };
  const match = res.text.match(/\{[\s\S]*\}/);
  try {
    const parsed = JSON.parse(match ? match[0] : res.text);
    return { pass: parsed.pass === true, detail: String(parsed.reason ?? ''), judgeCostUsd: res.costUsd };
  } catch {
    return { pass: false, detail: `judge returned non-JSON: ${res.text.slice(0, 120)}`, judgeCostUsd: res.costUsd };
  }
}

// ---------- one trial ----------
function prepareCwd(testCase, suite, arm, mode) {
  const cwd = mkdtempSync(join(tmpdir(), `skill-eval-${testCase.id}-`));
  if (testCase.fixture) cpSync(resolve(HERE, testCase.fixture), cwd, { recursive: true });
  if (arm === 'skill' && mode === 'installed') {
    for (const s of suite.skillDirs) {
      const target = join(cwd, '.claude', 'skills', s.name);
      mkdirSync(dirname(target), { recursive: true });
      cpSync(s.dir, target, { recursive: true });
    }
  }
  return cwd;
}

async function runTrial({ testCase, suite, arm, rep, args, injected }) {
  const cwd = prepareCwd(testCase, suite, arm, args.mode);
  const useInject = arm === 'skill' && args.mode === 'inject';
  // In installed mode the agent must be able to call the Skill tool to load the skill.
  // Both arms get the same tool list so the comparison stays fair.
  const caseTools = testCase.tools ?? '';
  const tools = args.mode === 'installed' && !/\bSkill\b/.test(caseTools)
    ? [caseTools, 'Skill'].filter(Boolean).join(',')
    : caseTools;
  const run = await runClaude({
    prompt: testCase.prompt,
    model: args.model,
    cwd,
    systemPrompt: args.mode === 'installed' ? undefined : NEUTRAL_SYSTEM_PROMPT,
    appendSystemPrompt: useInject ? injected : undefined,
    tools,
    maxTurns: testCase.max_turns,
    timeoutMs: testCase.timeout_ms,
  });
  const checks = [];
  let judgeCostUsd = 0;
  if (!run.error) {
    for (const check of testCase.checks) {
      if (check.arms && !check.arms.includes(arm)) continue;
      const result = await runCheck(check, run, cwd, testCase.prompt);
      judgeCostUsd += result.judgeCostUsd ?? 0;
      checks.push({ type: check.type, label: check.label ?? check.criterion ?? check.pattern ?? check.type, ...result });
    }
  }
  const passed = !run.error && checks.every((c) => c.pass);
  return { caseId: testCase.id, arm, rep, cwd, passed, checks, judgeCostUsd, ...run };
}

// Committed results must not carry the maintainer's home folder or user name.
// Hidden or bidi Unicode from model output is written as \\uXXXX escapes (same JSON value),
// so reviewers can see it and the repo's hidden-character check stays meaningful.
const HIDDEN_CHARS = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF\u00AD]/g;

function redact(text) {
  const home = homedir();
  let user = '';
  try { user = userInfo().username; } catch { /* no user info available */ }
  let out = home ? text.split(home).join('~') : text;
  if (user && user.length > 2) out = out.split(user).join('user');
  // Agents sometimes guess other home paths; never commit any of them. Temp folders carry
  // machine-specific ids, so they become $TMPDIR.
  return out
    .replace(HIDDEN_CHARS, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)
    .replace(/\/(Users|home)\/(?!user\b)[A-Za-z0-9._-]+/g, '/$1/user')
    .replace(/(?:\/private)?\/var\/folders\/[A-Za-z0-9_+-]+\/[A-Za-z0-9_+-]+\/T/g, '$TMPDIR')
    .replace(/(?:\/private)?\/tmp\/claude-\d+/g, '$TMPDIR');
}

// ---------- scheduling ----------
async function pool(tasks, limit, onDone) {
  const results = [];
  let index = 0;
  async function worker() {
    while (index < tasks.length) {
      const my = index++;
      results[my] = await tasks[my]();
      onDone(results[my]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
  return results;
}

// ---------- reporting ----------
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const median = (xs) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const pct = (a, b) => (b ? `${(((a - b) / b) * 100).toFixed(1)}%` : 'n/a');

function armStats(list) {
  const ok = list.filter((t) => !t.error);
  return {
    n: list.length,
    passRate: list.length ? list.filter((t) => t.passed).length / list.length : 0,
    outputTokensMedian: median(ok.map((t) => t.outputTokens)),
    inputTokensMedian: median(ok.map((t) => t.inputTokens)),
    costMean: mean(ok.map((t) => t.costUsd)),
    durationMedianMs: median(ok.map((t) => t.durationMs)),
    errors: list.length - ok.length,
  };
}

function summarize(trials, suite) {
  const byCase = {};
  for (const t of trials) {
    byCase[t.caseId] ??= { baseline: [], skill: [] };
    byCase[t.caseId][t.arm].push(t);
  }
  const rows = Object.entries(byCase).map(([id, arms]) => ({ id, baseline: armStats(arms.baseline), skill: armStats(arms.skill) }));
  const sumOut = (arm) => trials.filter((t) => t.arm === arm && !t.error).reduce((a, t) => a + t.outputTokens, 0);
  const totals = {
    baseline: { outputTokens: sumOut('baseline'), ...armStats(trials.filter((t) => t.arm === 'baseline')) },
    skill: { outputTokens: sumOut('skill'), ...armStats(trials.filter((t) => t.arm === 'skill')) },
    benchmarkCostUsd: trials.reduce((a, t) => a + (t.costUsd ?? 0) + (t.judgeCostUsd ?? 0), 0),
  };
  return { skill: suite.skill, rows, totals };
}

function toMarkdown(summary, meta) {
  const lines = [
    `# Benchmark run: ${summary.skill}`,
    '',
    `- Date: ${meta.date}`,
    `- Model: \`${meta.model}\` (judge: \`${JUDGE_MODEL}\`)`,
    `- Mode: \`${meta.mode}\`, repetitions per arm: ${meta.reps}`,
    `- Claude Code: \`${meta.claudeVersion}\``,
    `- Total benchmark spend: $${summary.totals.benchmarkCostUsd.toFixed(4)}`,
    '',
    '| Case | Pass (baseline) | Pass (skill) | Median output tokens (baseline -> skill) | Change | Errors |',
    '|---|---|---|---|---|---|',
  ];
  for (const r of summary.rows) {
    lines.push(`| ${r.id} | ${(r.baseline.passRate * 100).toFixed(0)}% | ${(r.skill.passRate * 100).toFixed(0)}% | ${r.baseline.outputTokensMedian} -> ${r.skill.outputTokensMedian} | ${pct(r.skill.outputTokensMedian, r.baseline.outputTokensMedian)} | ${r.baseline.errors + r.skill.errors} |`);
  }
  const t = summary.totals;
  lines.push('', `**Overall:** pass rate ${(t.baseline.passRate * 100).toFixed(1)}% -> ${(t.skill.passRate * 100).toFixed(1)}%, total output tokens ${t.baseline.outputTokens} -> ${t.skill.outputTokens} (${pct(t.skill.outputTokens, t.baseline.outputTokens)}).`);
  return lines.join('\n') + '\n';
}

function claudeVersion() {
  return new Promise((res) => {
    const c = spawn('claude', ['--version']);
    let out = '';
    c.stdout.on('data', (d) => (out += d));
    c.on('close', () => res(out.trim()));
    c.on('error', () => res('unknown'));
  });
}

// ---------- main ----------
async function main() {
  const args = parseArgs(process.argv);
  const suite = loadSuite(args.cases);
  const cases = suite.cases.filter((c) => !args.only || args.only.includes(c.id));
  if (!cases.length) throw new Error('No cases selected');
  const injected = suite.skillDirs
    .map((s) => buildInjectedSkillText(s.dir, suite.include_references !== false))
    .join('\n\n');
  const plan = [];
  for (const testCase of cases) {
    for (let rep = 1; rep <= args.reps; rep++) {
      for (const arm of ['baseline', 'skill']) plan.push({ testCase, arm, rep });
    }
  }
  console.log(`${suite.skill}: ${cases.length} cases x ${args.reps} reps x 2 arms = ${plan.length} runs on ${args.model} (${args.mode})`);
  if (args.dryRun) return;

  mkdirSync(args.out, { recursive: true });
  const startedAt = new Date().toISOString();
  const partialPath = args.resume ?? join(args.out, `${startedAt.slice(0, 16).replace(':', '')}-${args.model}-${args.mode}.partial.jsonl`);
  const previous = args.resume && existsSync(args.resume)
    ? readFileSync(args.resume, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((t) => !t.error)
    : [];
  const key = (t) => `${t.caseId}|${t.arm}|${t.rep}`;
  const have = new Map(previous.map((t) => [key(t), t]));
  const todo = plan.filter((p) => !have.has(key({ caseId: p.testCase.id, arm: p.arm, rep: p.rep })));
  if (previous.length) console.log(`resuming: ${have.size} trials reused, ${todo.length} to run`);

  let spent = [...have.values()].reduce((a, t) => a + (t.costUsd ?? 0) + (t.judgeCostUsd ?? 0), 0);
  let done = have.size;
  const tasks = todo.map((p) => async () => {
    if (spent > args.budgetUsd) {
      return { caseId: p.testCase.id, arm: p.arm, rep: p.rep, error: 'skipped: budget exhausted', toolUses: [], passed: false };
    }
    return runTrial({ ...p, suite, args, injected });
  });
  const fresh = await pool(tasks, args.concurrency, (t) => {
    spent += (t.costUsd ?? 0) + (t.judgeCostUsd ?? 0);
    done++;
    const { cwd, ...publicTrial } = t;
    appendFileSync(partialPath, redact(JSON.stringify(publicTrial)) + '\n');
    const status = t.error ? `ERROR ${t.error.slice(0, 80)}` : t.passed ? 'pass' : 'FAIL';
    console.log(`[${done}/${plan.length}] ${t.caseId} ${t.arm}#${t.rep} ${status} out=${t.outputTokens ?? '-'} $${spent.toFixed(3)}`);
  });

  const trials = [...have.values(), ...fresh];
  const meta = { date: new Date().toISOString(), model: args.model, mode: args.mode, reps: args.reps, claudeVersion: await claudeVersion(), resumedTrials: have.size, runnerVersion: RUNNER_VERSION };
  const summary = summarize(trials, suite);
  const stamp = `${meta.date.slice(0, 16).replace(':', '')}-${args.model}-${args.mode}`;
  // Temp paths are machine-specific noise; drop them from the committed record.
  const publicTrials = trials.map(({ cwd, ...rest }) => rest);
  writeFileSync(join(args.out, `${stamp}.json`), redact(JSON.stringify({ meta, summary, trials: publicTrials }, null, 2)));
  writeFileSync(join(args.out, `${stamp}.md`), toMarkdown(summary, meta));
  console.log('\n' + toMarkdown(summary, meta));
}

main().catch((err) => {
  console.error(`run.mjs: ${err.message}`);
  process.exit(1);
});
