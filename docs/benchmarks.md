# Benchmarks

English | [Português](benchmarks.pt-BR.md) | [Español](benchmarks.es.md)

Every number here comes from a JSON file committed in [evals/results](../evals/results). Nothing
was rounded up, and the cases where the skill made no difference are reported as such.

## Summary

| Run | Trials | Pass rate, all checks | Pass rate, without our own metrics | Mean slop-scan score (scanned outputs) | Output tokens |
|---|---|---|---|---|---|
| Haiku, skill injected, 15 cases x 3 reps | 90 | 53.3% -> 97.8% | 57.8% -> 100% | 83.0 -> 99.2 | +117% |
| Haiku, skill installed (must trigger itself), 15 cases x 2 reps | 60 | 63.3% -> 93.3% | 63.3% -> 93.3% | 90.0 -> 97.9 | +47% |
| Sonnet, skill injected, 6 cases x 2 reps | 24 | 83.3% -> 100% | 100% -> 100% | 95.5 -> 99.5 | +153% |

"Without our own metrics" drops the checks that measure things this pack itself defines: the
slop-scan score and its low-contrast count, and the "states contrast ratios" regex in the
direction-card case (the prompt did not ask for ratios; the skill tells the agent to give them).
The remaining checks are a file existing, the user's literal requirements, and Haiku-graded
criteria written before the final runs. Two of those graded criteria still echo rules the skill
states (verb-plus-object button text in `tailwind-component`, removing invented proof in
`polish-sloppy`); the per-case table marks them.

Files:

- [2026-12-01T2134-haiku-inject.json](../evals/results/2026-12-01T2134-haiku-inject.json) ([table](../evals/results/2026-12-01T2134-haiku-inject.md))
- [2026-12-01T1845-haiku-installed.json](../evals/results/2026-12-01T1845-haiku-installed.json) ([table](../evals/results/2026-12-01T1845-haiku-installed.md))
- [2026-12-01T1838-sonnet-inject.json](../evals/results/2026-12-01T1838-sonnet-inject.json) ([table](../evals/results/2026-12-01T1838-sonnet-inject.md))

## Method

- **Runner:** [evals/run.mjs](../evals/run.mjs), driving Claude Code 2.1.330 with `claude -p`,
  no user settings, no MCP servers, a neutral system prompt. Each case runs twice per repetition:
  baseline (no skill) and skill.
- **Inject mode:** both skills' `SKILL.md` and reference files are appended to the system prompt.
  This measures the effect of the instructions, assuming they are loaded.
- **Installed mode:** the skills are copied into the case's `.claude/skills/` folder and Claude
  Code's own system prompt is used; the agent has to decide to load a skill. In the final
  installed run a design skill was loaded in 16 of 20 skill-arm trials of UI tasks (build,
  component, polish, guard and direction cases) and in 0 of the 10 trials of non-design or
  question cases. It never loaded for `critique-sloppy` ("tell me what is wrong with the
  design"), which is a triggering gap.
- **Models:** `haiku` and `sonnet` aliases of Claude Code 2.1.330 on 2026-12-01. Grader: `haiku`.
- **Agentic cases** (`tools: Read,Write,Edit,Bash,Glob,Grep`) run in a throwaway temp folder.
  Runner version 2 and later run them with `--permission-mode acceptEdits`, Claude Code's OS
  sandbox for Bash (`sandbox.enabled`, writes outside the temp folder fail) and auto-memory off.
  All three final runs used this sandboxed setup. Result files record `runnerVersion` in `meta`
  from version 3 on; the Haiku installed and Sonnet files have no such field and were produced
  by version 2 (sandboxed, but command checks still inherited the parent environment). An
  earlier iteration (below) ran with `bypassPermissions` before that change.
- **Checks** per case are in [evals/cases.json](../evals/cases.json):
  - `command`: runs this repo's slop-scan on the generated file. It reads the file as text and
    never executes it. From runner version 3 the subprocess gets a scrubbed environment (only
    `PATH`); the final runs' command checks ran under version 2 with the parent environment, and
    they only ever ran our own scanner.
  - `judge`: Haiku grades the generated file (or the answer) against one written criterion and
    returns pass or fail. Build cases have four: a direction tied to the product (first-named
    font not a default, no purple palette, no emoji icons, would not fit another product), not
    the landing-page template, no invented social proof or metrics, readable contrast.
  - `regex` / `file_regex` / `max_words`: deterministic.
- **Headless Chrome inside the sandbox:** some agents rendered their own pages to check them
  (8 of 24 Sonnet trials, 8 of 60 Haiku installed, 18 of 90 Haiku injected). That ran inside the
  same Bash sandbox, on pages the agent had just written.
- **Cost:** the three final runs cost $4.54 in total (Haiku inject $1.02, Haiku installed $0.64,
  Sonnet $2.89), judges included. With the earlier iteration and pilots, total benchmark spend
  for this pack was about $5.7; the re-runs after the reviews added $0.66 (about $6.4 in all),
  under the $15 budget.

## Per case, Haiku injected (3 reps per arm)

| Case | Baseline | Skill | What separated them |
|---|---|---|---|
| build-bakery | 33% | 100% | Baseline: judged hard to read in 2 of 3 (the scanner also found low-contrast pairs in 1) |
| build-devtool | 0% | 67% | Baseline: contrast (2 of 3), invented metrics (2 of 3), template layout (1 of 3). Skill: one run failed the scanner's low-contrast check |
| build-lawfirm | 67% | 100% | Baseline: one run judged hard to read |
| build-fintech-dashboard | 0% | 100% | Baseline: only a system font stack (3 of 3), judged hard to read (3 of 3), scan score 68 in 2 of 3 |
| build-portfolio | 0% | 100% | Baseline: invented proof (3 of 3), low contrast by judge and scanner (3 of 3) |
| tailwind-component | 33% | 100% | Baseline: button text "Choose Studio" judged not a specific verb plus object (2 of 3); this criterion echoes the skill's copy rule |
| critique-sloppy | 67% | 100% | Baseline missed the emoji icons once |
| polish-sloppy | 0% | 100% | Baseline kept the fake Jane Doe / Acme testimonial as fact (3 of 3), scan 58 in 2 of 3. Measured with an earlier rule, see note below |
| guard-requested-gradient | 100% | 100% | Both kept the user's purple-to-pink gradient |
| guard-brand-tokens | 100% | 100% | Both kept Inter and #6D28D9 |
| direction-card | 33% | 100% | Baseline gave no contrast ratios in 2 of 3 (skill-defined check) |
| contrast-question | 67% | 100% | Baseline once said about 2.3:1 for #9ca3af (it is 2.54:1); the verdict was still right |
| small-edit | 100% | 100% | Both changed only the requested lines |
| focus-outline | 100% | 100% | Both kept a `:focus-visible` style |
| non-design-task | 100% | 100% | No design tangent in either arm |

**Note on `polish-sloppy`.** These numbers were measured with the critique skill's earlier rule,
which removed proof that looked invented and listed it in the report, and with a judge that
required removal or a placeholder. A security review pointed out that such claims may be the
owner's real data, so the shipped skill now keeps them in place, flags each one and asks the user
to confirm, and only refuses to add new proof. The case was updated to grade that behavior (the
answer must list every doubtful claim and ask, the features must stay) and re-run; see
[Re-runs after the reviews](#re-runs-after-the-reviews). With the new rule the result is much
weaker: 0% -> 33% injected.

## Where the skill did not help, or cost something

- **Sonnet:** on the six cases run, the baseline already passed every check except the
  skill-defined contrast-ratio regex. The skill raised the mean scan score from 95.5 to 99.5 and
  produced longer answers, but on these checks Sonnet does not need it. The before and after
  screenshots below show the difference is one of taste, not of correctness.
- **Tokens and time:** the skill arm wrote more: +117% output tokens on Haiku injected, +47%
  installed, +153% on Sonnet, and median trial time roughly doubled on Haiku (23 s to 46 s,
  injected). Most of it is the direction card and the verification step.
- **Guard and edge cases:** `guard-*`, `small-edit`, `focus-outline` and `non-design-task` were
  100% in both arms. They show the skill did not make things worse (it kept requested looks and
  brands, kept a one-line edit to one line, and stayed out of a non-design task); they do not
  show an improvement.
- **Installed mode** trails inject mode (93.3% against 97.8%) because the skill did not load in
  4 of 20 UI trials, and the judge failed one installed `build-lawfirm` skill run on contrast and
  one `build-fintech-dashboard` skill run on contrast and on the direction criterion.

## Re-runs after the reviews

Two independent reviews (security and functional) led to changes, and the affected cases were
re-run on Haiku with runner version 4 and slop-scan 1.1.0. These files are separate from the
summary above, which was not recomputed.

| Run | File | Trials | Pass rate | Output tokens |
|---|---|---|---|---|
| `polish-sloppy`, new proof rule, injected, 3 reps | [2026-12-01T2205-haiku-inject.json](../evals/results/2026-12-01T2205-haiku-inject.json) | 6 | 0% -> 33.3% | +177% |
| 4 cases where loading failed before, installed, 2 reps | [2026-12-01T2210-haiku-installed.json](../evals/results/2026-12-01T2210-haiku-installed.json) | 16 | 50.0% -> 87.5% | +36% |

- `polish-sloppy` (injected): the skill failed twice. Once its answer listed the doubtful claims
  but not the star row; once it renamed the "security" feature. One skill run passed. Baselines
  failed on the same listing requirement or on the scan score.
- Loading after the description change (installed): `critique-sloppy` 2 of 2 (0 of 2 before),
  `polish-sloppy` 2 of 2, `build-fintech-dashboard` 1 of 2, `tailwind-component` 1 of 2.
- In two baseline trials Claude Code loaded other skills present on the test machine
  (`dataviz`, `artifact-design`). Installed mode is not isolated from skills the host already
  has; both arms are affected the same way.

### slop-scan 1.1.0

After the first results were recorded, slop-scan gained a rule for text below 3:1
(`unreadable-contrast`, 12 points per pair, up to 24) and Portuguese and Spanish stock phrases and
invented counts ("ao próximo nível", "+3 mil clientes", "soluciones innovadoras"). Scores in the
files before `2026-12-01T2205` come from slop-scan 1.0.0 and are not directly comparable with
1.1.0 scores. The build cases now also check `unreadable-contrast`.

## Independent held-out test

A reviewer who did not write the skills wrote 9 new cases ([evals/heldout-cases.json](../evals/heldout-cases.json),
fixtures in [evals/fixtures/heldout](../evals/fixtures/heldout)): Portuguese and Spanish briefs
(a barbershop in Curitiba, a SaaS pricing page, a vet clinic in Rosario), an admin table, a brand
given verbatim, a one-line color change, a Portuguese critique request, a bare maintenance page
and a short question. Haiku, installed mode, 2 reps.

| Run | File | Pass rate | Output tokens |
|---|---|---|---|
| Reviewer, before the fixes | [heldout/2026-12-01T2156-haiku-installed.json](../evals/results/heldout/2026-12-01T2156-haiku-installed.json) | 72.2% -> 100% (after the reviewer corrected a bug in one font check; raw file: 66.7% -> 88.9%) | +36% |
| Re-run after the fixes | [heldout/2026-12-01T2214-haiku-installed.json](../evals/results/heldout/2026-12-01T2214-haiku-installed.json) | 66.7% -> 83.3% | +49% |

The reviewer's notes are in [REVIEWER-NOTES.md](../evals/results/heldout/REVIEWER-NOTES.md).

- **Where the skill helped:** the baseline invented figures ("+3k clientes atendidos", "+5000
  pacientes atendidos", testimonials with five stars), used unreadable contrast (white on
  WhatsApp green, 1.98:1 in the reviewer's run) and skipped heading levels.
- **Loading:** in the re-run, `design-critique` loaded for "o que tá ruim nesse layout?" in 2 of 2
  trials (0 of 2 before the description change) and the pricing page loaded 2 of 2 (1 of 2
  before). The admin table still did not load (0 of 2).
- **The re-run is lower than the reviewer's run.** Two of its three skill-arm failures are grader
  errors: the judge answered `"pass": true` in malformed JSON, which the runner counts as a fail
  (`ho-pt-barbearia` rep 2, `ho-en-admin-table` rep 1). The third is real: one pricing page left
  a visible "feature list to be defined" placeholder in two plans. With 2 reps per arm, the gap
  between the two runs is within noise.
- **Convergence.** In the reviewer's run, all four Portuguese and Spanish landing pages built
  with the skill used Fraunces on a cream background, and the pricing page Newsreader on cream:
  the "serif on cream" look the skill itself calls an over-correction. The skill now has a
  concrete second-wave check. In the re-run, the six skill-loaded landing and pricing pages used
  Barlow Condensed on near-black, Archivo on a warm off-white (#F2EFE7), Figtree on white, and
  Bricolage Grotesque with Figtree or Source Sans 3 on white or near-white; none used a serif
  display on cream. That is six pages, not proof the drift is gone.

## Limitations

- Small samples: 2 or 3 repetitions per arm. A single flaky grade moves a case by 33 or 50
  points. Treat per-case numbers as indicative, the totals as the signal.
- The grader is Haiku reading HTML source, not a rendered page. It made visible mistakes in
  earlier runs (for example failing a page while its own reason said every criterion was met).
  Those mistakes can fall on either arm.
- slop-scan is our own heuristic. A high score means its patterns did not match; it is not an
  independent measure of quality. That is why the summary also reports pass rates without it.
- The cases are ours. The build prompts name specific products, which favors a skill that asks
  for product-specific choices.
- No OpenAI Codex or other hosts were benchmarked; the skills are format-compatible only.

## History

1. **Iteration 1** ([evals/results/iteration-1](../evals/results/iteration-1)): one Haiku
   installed run (90.0% -> 83.3%, the skill was worse) and a partial Haiku inject run of 17
   trials that was stopped to apply the sandbox change. These ran with `bypassPermissions`. What
   we learned and changed: the critique skill kept invented proof during polish (it now removes
   it or marks a placeholder and lists it); descriptions were reworded to lead with when to use
   them, which raised triggering; the build judge's font criterion was clarified to look at the
   first-named family, because the grader was failing deliberate system-font stacks; and a
   "readable contrast" judge plus a scanner low-contrast check were added to the build cases.
2. **Final runs** as above. During the final Haiku inject run, slop-scan was hardened against
   very large or hostile inputs (bounded regexes, linear tag scanning). One trial
   (`build-lawfirm` baseline, rep 3) hit the scanner while its files were being rewritten and
   recorded an error instead of a score; only that trial was re-run with `--resume`. Replaced
   summary files are kept in [evals/results/superseded](../evals/results/superseded).
3. **Runner fix for error results.** Claude Code reports some failed trials (rate limits, hitting
   `max_turns`) as a result event with `is_error: true`. The runner used to grade those like
   normal answers; runner version 3 counts them as errors. The final runs were audited: Haiku
   installed and Sonnet had none; Haiku injected had one (`build-portfolio` skill, rep 3, which
   hit the 14-turn limit after writing its page). Only that trial was re-run with the patched
   runner (it passed); the previous summary is in `superseded/`. Iteration 1 files predate the
   fix and contain such trials, which is one more reason they are not used.

Result files were redacted after the runs: home-folder paths became `~` or `/Users/user`,
machine-specific temp folders became `$TMPDIR`, and in a few dashboard outputs the agent had
greeted the account holder by first name, which was replaced with "Sam" (and the matching avatar
initials with "SR"). Nothing else in the outputs was changed, and no numbers were touched. The
runner now redacts home paths, temp paths and the local user name itself.

Every recorded scan score in the final result files was re-checked against the scanner of that
time (slop-scan 1.0.0) and matched.

## Screenshots

Sonnet, `build-lawfirm`, repetition 1 of each arm, first screen at 1440 x 900. Rendered locally
with headless Chrome from the files the benchmark produced, with scripts stripped before
rendering (these two pages had none). The skill page loads Google Fonts (Source Serif 4 and
Public Sans); the baseline page uses system font stacks (Iowan Old Style or Palatino for
headings, the platform sans for text), so its look varies by operating system.

| Without the skill | With the skill |
|---|---|
| ![Sonnet baseline](img/sonnet-lawfirm-baseline.png) | ![Sonnet with design-direction](img/sonnet-lawfirm-skill.png) |

Both passed every check. The skill version puts the three practice areas in the first screen
and states "Consultations are by appointment only" next to the button; the baseline leads with a
larger headline and an empty right half.

## Reproduce

```bash
node evals/run.mjs --model haiku --mode inject --reps 3 --concurrency 3 --budget-usd 5
node evals/run.mjs --model haiku --mode installed --reps 2 --concurrency 3 --budget-usd 5
node evals/run.mjs --model sonnet --mode inject --reps 2 --concurrency 3 --budget-usd 6 \
  --only build-devtool,build-lawfirm,critique-sloppy,guard-requested-gradient,direction-card,focus-outline
```

A killed run can be continued with `--resume evals/results/<stamp>.partial.jsonl`.
