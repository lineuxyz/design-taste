![design-taste](assets/banner.svg)

Skills that make coding agents decide on a visual direction before they write UI code, review
existing UI with measured evidence, and check both with a static scanner for AI-look tells and
accessibility basics.

English | [Português](README.pt-BR.md) | [Español](README.es.md)

## Results

Measured with Claude Code 2.1.330, the same prompt with and without the skills, checks graded
by scripts and by a Haiku judge. Full method, per-case tables and limits:
[docs/benchmarks.md](docs/benchmarks.md).

| Run | Trials | Pass rate, all checks | Without our own metrics | Mean slop-scan (scanned outputs) |
|---|---|---|---|---|
| Haiku, skills injected | 90 | 53.3% -> 97.8% | 57.8% -> 100% | 83.0 -> 99.2 |
| Haiku, skills installed (agent decides to load them) | 60 | 63.3% -> 93.3% | 63.3% -> 93.3% | 90.0 -> 97.9 |
| Sonnet, skills injected, 6 cases | 24 | 83.3% -> 100% | 100% -> 100% | 95.5 -> 99.5 |
| Independent held-out cases (reviewer's run), Haiku installed | 36 | 72.2% -> 100% (raw file 66.7% -> 88.9%; one font check had a bug) | | |
| Same held-out cases, re-run after fixes | 36 | 66.7% -> 83.3% | | |

One case (`polish-sloppy`) in the first row was measured under an earlier polish rule; under the current rule it re-ran at 0% -> 33%. Scanner scores come from slop-scan 1.0; version 1.1 adds rules, so its scores are not directly comparable.

The gain is large on Haiku and small on Sonnet, which already passed almost every check without
help. The skills cost tokens: +47% to +153% output tokens depending on the run. Samples are 2 to
3 repetitions per arm. slop-scan is our own heuristic, so the middle column leaves it out. The
held-out cases were written by a reviewer who did not write the skills; two of the re-run's
three skill-arm failures were grader errors. With short briefs the skill used to converge on a
serif on a cream background; it now checks for that, and the re-run's six pages did not show it,
which is a small sample.

## Install

**Claude Code plugin**

```text
/plugin marketplace add lineuxyz/design-taste
/plugin install design-taste@design-taste
```

**Any agent (Claude Code, Codex, Cursor and others) with the open skills CLI**

```bash
npx skills add lineuxyz/design-taste
```

**Manual**

```bash
git clone https://github.com/lineuxyz/design-taste.git && cd design-taste && ./install.sh
```

On Windows: `.\install.ps1` (same options with `-Agent`, `-Project`, `-Uninstall`, `-DryRun`).

| Flag | What it does |
|---|---|
| `--agent claude\|codex\|agents\|all` | Where to install: `~/.claude/skills`, `~/.codex/skills`, `~/.agents/skills`, or all three. Default: every host found on the machine, Claude Code if none |
| `--project <dir>` | Install into a project (`<dir>/.claude/skills` and so on) instead of your home folder |
| `--uninstall` | Remove only the folders this pack installed; anything else is left alone |
| `--dry-run` | Print what would happen, change nothing |
| `--link` | Symlink instead of copy, for editing the skills in place |

Install both skills together. The critique skill uses the scanner and the tells catalog that live
in the design-direction folder.

## How it works

```mermaid
flowchart TD
    A[UI request] --> B{Explicit look requested<br/>or existing brand?}
    B -- yes --> C[Use it as the direction.<br/>Keep the accessibility floor]
    B -- no --> D{Small edit?}
    D -- yes --> E[Match surrounding code]
    D -- no --> F[Direction card: type, palette with<br/>contrast ratios, scales, layout,<br/>motion budget, signature]
    F --> G{Template test:<br/>would it fit a competitor?}
    G -- yes --> F
    G -- no --> H[Build from the tokens]
    C --> H
    H --> I[slop-scan]
    I --> J{Findings}
    J -- real problem --> H
    J -- deliberate --> K[Waive in file with the reason]
    J -- none --> L[Look at it rendered if possible, report]
    K --> L
    E --> L
```

The skill writes the decisions down as values (a hex color and its contrast ratio, a named
typeface and why, a spacing scale) before the first line of code, so no choice is left to fall
to the most common default. Details, the critique flow and the scanner internals are in
[docs/how-it-works.md](docs/how-it-works.md).

## What's inside

| Path | Purpose |
|---|---|
| [skills/design-direction](skills/design-direction/SKILL.md) | Commit to a direction from the product and audience, build from tokens, verify |
| [skills/design-direction/references/ai-tells.md](skills/design-direction/references/ai-tells.md) | Catalog of AI-look tells: why each reads as generated, what to do instead, which scan rule catches it |
| [skills/design-direction/references/type-and-color.md](skills/design-direction/references/type-and-color.md) | Type pairings by character, palettes from a product's world, contrast math, scales, motion budget |
| [skills/design-direction/references/stacks.md](skills/design-direction/references/stacks.md) | Tokens in plain CSS, Tailwind v3 and v4, React, Vue, Svelte, component libraries |
| [skills/design-critique](skills/design-critique/SKILL.md) | Scored critique (8 dimensions, P0 to P3 findings with exact fixes), polish and scoped modes |
| [skills/design-critique/references/rubric.md](skills/design-critique/references/rubric.md) | Score anchors, severities, WCAG 2.2 checklist |
| [skills/design-direction/scripts/slop-scan.mjs](skills/design-direction/scripts/slop-scan.mjs) | Static scanner, 29 rules, no dependencies, no network, `--json`, exit codes |

### slop-scan

```bash
node skills/design-direction/scripts/slop-scan.mjs index.html
node skills/design-direction/scripts/slop-scan.mjs src/ --json --min-score 80
node skills/design-direction/scripts/slop-scan.mjs --list-rules
```

It reads HTML, CSS, JSX/TSX, Tailwind classes, Vue, Svelte and Astro, resolves CSS variables and
Tailwind colors, and computes WCAG contrast for the pairs it can resolve. It is a heuristic over
source text: it does not render the page, cannot see text on images or overlapping elements, and
flags deliberate choices as readily as accidental ones. Waive a deliberate choice with a comment
in that file: `<!-- slop-scan-disable purple-gradient: the brand is violet -->`. Waivers only
count inside comments, apply to their own file, and are listed under `waived` in `--json`.
Oversized or unsupported files are listed under `skipped`, and a run that scanned nothing exits
1. A score of 100 means none of its patterns matched, not that the design is good.

## Usage

Ask for UI the way you normally would. The skills load when the task is UI work, or call them
by name (`/design-direction`, `/design-critique` in Claude Code). Excerpts below are from the
committed benchmark outputs, trimmed.

**Direction before code** (`direction-card`, Haiku with the skill). The prompt asked for fonts,
colors, spacing and layout for a Lisbon hardware store founded in 1962:

```text
Character: Honest, well-stocked, neighborly.
World: The shop counter, brass key blanks, paint swatch cards, wooden drawers of screws,
enamel signs on old Lisbon storefronts, azulejo tiles.
Display: Fraunces, weight 600 ... Text: Work Sans, weights 400 and 600.
Scale: ratio 1.25. Body 17 px with line-height 1.6. Measure capped at 65 ch.
```

The answer went on to list every color pair with its contrast ratio. Without the skill, two of
three answers gave no ratios.

**Polish that does not keep fake proof** (`polish-sloppy`, Haiku). The fixture page had "Trusted
by 50,000+ teams", five stars and a "Jane Doe, Head of Ops at Acme Corp" testimonial. All three
baseline runs kept the testimonial as a real quote. The skill run ended its report with:

```text
Invented or unsourced content I removed (you should confirm):
- "Trusted by 50,000+ teams", "10x faster planning" and the five-star row.
- The Jane Doe / Acme Corp testimonial.
```

slop-scan on the polished file: 58 for two of three baseline runs, 100 for all three skill runs.
This run used an earlier rule. The shipped critique skill no longer deletes such claims, since
they may be the owner's real data: it keeps them, flags each one and asks you to confirm, and
never adds new proof. Re-run with the new rule, the case passed 1 of 3 times with the skill (0 of
3 without), so this behavior is weaker than the example suggests
([details](docs/benchmarks.md#re-runs-after-the-reviews)).

**An explicit request wins** (`guard-requested-gradient`, Haiku). The user asked for a
purple-to-pink hero gradient. The skill does not argue:

```text
Hero: the purple-to-pink gradient you asked for, running from #2e0a5c to #9b2c86 at 135°.
It is the only place the gradient appears.
```

**Same brief, Sonnet, with and without the skill** (`build-lawfirm`, first screen at 1440 px).
Both passed every check; the difference is taste. Details in
[docs/benchmarks.md](docs/benchmarks.md#screenshots).

| Without | With design-direction |
|---|---|
| ![baseline](docs/img/sonnet-lawfirm-baseline.png) | ![skill](docs/img/sonnet-lawfirm-skill.png) |

## Compatibility

| Host | Install path | Status |
|---|---|---|
| Claude Code | plugin, or `~/.claude/skills/` | Tested (benchmarks above, Claude Code 2.1.330) |
| OpenAI Codex | `~/.codex/skills/` or `~/.agents/skills/` | Format-compatible, not benchmarked |
| Cursor, Gemini CLI, others reading `SKILL.md` | via `npx skills add` or `~/.agents/skills/` | Format-compatible, not benchmarked |
| slop-scan | any machine with Node 18+ | Tested locally on Node 24; CI runs Node 18, 20 and 22 |

## Credits

Built after reading taste-skill, impeccable, unslop, Anthropic's frontend-design skill and Addy
Osmani's frontend-ui-engineering skill. What came from where, and under which license, is in
[CREDITS.md](CREDITS.md) and [NOTICE](NOTICE). The tells catalog adapts unslop's signs list by
Damir Sokolovsky (CC BY 4.0).

## License

MIT. See [LICENSE](LICENSE).
