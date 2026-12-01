# Held-out run: reviewer notes

Run: `2026-12-01T2156-haiku-installed.json` / `.md` (9 cases, Haiku, installed mode, 2 reps, $0.33).

## Correction after the run

`ho-edge-brand-verbatim` failed all 4 trials in the raw file because of a bug in the reviewer's
check: the regex required `font-family: 'Oswald'` literally, but every trial (both arms) declared
the fonts in custom properties (`--font-display: 'Oswald', ...`) and used `var()`. The pattern in
`evals/heldout-cases.json` is now fixed; re-applied to the four generated files, all of them pass
both font checks, and nothing else in those trials failed except baseline rep 1 (same bug).

Corrected table row: ho-edge-brand-verbatim 100% -> 100%.
Corrected overall (per arm, 18 trials each): 13/18 (72.2%) -> 18/18 (100%). An earlier version of this note said 25/36 -> 34/36 (69.4% -> 94.4%); that was an arithmetic error, corrected by the coordinator after an independent recount. The raw files are left unchanged.

## Skill loading (installed mode)

Skill tool called in the skill arm: pt-barbearia 2/2, pt-saas-precos 1/2, es-veterinaria 2/2,
en-admin-table 0/2, brand-verbatim 2/2, oneline-tweak 0/2, critique-pt 0/2 (design-critique never
loaded), bare-maintenance 0/2, pt-quick-question 0/2. Passes in arms where the skill did not load
are noise, not skill effect.

## Secondary: slop-scan (pack's own heuristic, not used for pass/fail)

Mean over the 12 generated pages per arm (barbearia, precos, veterinaria, admin, brand,
maintenance): baseline 81.0, skill 96.7.

## Observation

All 4 PT/ES landing pages where the skill loaded used Fraunces on a warm cream background
(#F3EDE3 to #FBF7F1), and the one skill-loaded pricing page used Newsreader on #F7F5F0. With a
sparse brief the skill converges on one house style, the "serif on cream" look its own SKILL.md
lists as an over-correction.

## Privacy

Outputs were scanned for personal names and e-mail addresses. Only fictional business addresses
appeared (placeholders for the barbershop and the vet clinic). Nothing was redacted.
