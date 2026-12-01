# Changelog

## 1.0.0 (2026-12-01)

- `design-direction` skill: direction card (type, color with contrast ratios, spacing, radius,
  layout, motion budget, signature), layer rules, exceptions for user-requested looks, existing
  brands and small edits.
- `design-critique` skill: eight scored dimensions, P0 to P3 findings with exact fixes, polish and
  scoped modes, WCAG 2.2 checklist.
- `slop-scan` 1.1.0: static, dependency-free checker with 29 rules for AI-look tells and accessibility
  basics in HTML, CSS, JSX/TSX, Tailwind, Vue, Svelte and Astro; English, Portuguese and Spanish
  copy patterns; JSON output, exit codes, waivers in comments, skipped-file reporting.
- Benchmarks on Claude Haiku and Sonnet, plus an independent held-out set, with raw results in
  `evals/results/`.
- Installers for Claude Code, OpenAI Codex and the shared `.agents` path.
