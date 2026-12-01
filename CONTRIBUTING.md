# Contributing

Issues and pull requests are welcome. A few rules keep the pack useful.

## Changing a skill

- Keep `SKILL.md` under about 300 lines; long lists go in `references/`.
- Rules must be concrete and checkable ("body text at least 4.5:1", not "ensure good contrast").
- Every new rule needs its exception: when should the agent not follow it?
- Run `node tests/validate.mjs` before opening the PR.

## Changing slop-scan

- No npm dependencies, no network, read-only. Node 18 or newer.
- Each rule lives in `skills/design-direction/scripts/lib/rules-*.mjs` with an id, severity,
  weight, cap and fix text. Add a fixture or an inline test case in `tests/slop-scan.test.mjs`
  for both a hit and a near-miss that must not fire.
- Run `node --test tests/*.test.mjs`.
- A new rule should catch something measurable in source. If it needs a rendered page, it belongs
  in the critique skill's checklist instead.

## Benchmarks

If your change claims to improve results, run the suite and commit the raw output:

```bash
node evals/run.mjs --mode inject --model haiku --reps 3 --concurrency 3 --budget-usd 5
```

Update `docs/benchmarks.md` (and its translations) from the committed files only. Report cases
that got worse too.

## Translations

`README.pt-BR.md`, `README.es.md` and `docs/*.pt-BR.md`, `docs/*.es.md` follow the English
structure. Brazilian Portuguese uses "você"; Spanish uses "tú". Keep commands, numbers and links
identical.

## Commit messages

`type: description`, where type is one of feat, fix, refactor, docs, test, chore, perf, ci.
