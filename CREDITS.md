# Credits

design-taste was built after reading five public skill repositories for frontend design. Each was
cloned at its latest commit on 2026-12-01 and read; none of their scripts, installers or hooks
were run. Licenses were checked in each repository's own license file. Star counts are from the
GitHub API on 2026-12-01.

| Source | License (from its file) | Stars | Last commit |
|---|---|---|---|
| [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | MIT | 124,042 | 2026-11-27 |
| [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | Apache-2.0 | 120,153 | 2026-12-01 |
| [heydamir/unslop](https://github.com/heydamir/unslop) | CC BY 4.0 | 24,731 | 2026-11-15 |
| [anthropics/skills](https://github.com/anthropics/skills), `skills/frontend-design` | Apache-2.0 (`skills/frontend-design/LICENSE.txt`; the repository itself has no top-level license) | 203,132 | 2026-11-16 |
| [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills), `skills/frontend-ui-engineering` | MIT | 121,800 | 2026-11-23 |

## What we took, what we left

### taste-skill (MIT)

- **Strong:** decides the page by the kind of business (a bakery is not a SaaS); copy rules that
  are testable (h1 names what is sold and for whom, one hard fact on the first screen, buttons as
  verb plus object); a hard line against invented reviews and figures; checking the result in a
  real browser before shipping.
- **Weak for our purpose:** very large and prescriptive (a 380-line SKILL.md, 22 reference files,
  14 scripts, Node 22 plus Chrome required, a Stop hook in the skill frontmatter, random "dealing"
  of palettes and layouts). It bans violet outright, which conflicts with users who ask for it.
  Its issue tracker reports inspector false positives and conflicts between the brief and its gate.
- **Taken (ideas, own words):** business kind drives the direction; the copy rules above; "check
  it rendered" as a step; never invent proof. **Left:** the dealing system, the gate hook, the
  photo and effects pipelines.

### impeccable (Apache-2.0)

- **Strong:** a precise design vocabulary; "the brief wins" over the skill's own taste;
  refinement preserves, redesign replaces; surface modes (persuade, operate, read, experience)
  that scale ambition; a craft floor (contrast, measure, motion, states, themed browser surfaces);
  a deterministic detector with inline ignores and exit codes; a critique with heuristic scores
  and P0 to P3 severities.
- **Weak for our purpose:** the launcher runs a native binary that it downloads on first use
  (verified against checksums, but still a download); the skill depends on that CLI for context
  loading, screenshots and detection; dozens of commands to learn.
- **Taken (ideas and structure, own words, see NOTICE):** surface modes (renamed Persuade, Operate,
  Read, Showcase); "explicit brief wins"; polish preserves identity; severity levels; the idea of
  a static detector with waivers and exit codes, reimplemented from scratch as slop-scan with its
  own rules. No code was copied.

### unslop (CC BY 4.0, attribution required)

- **Strong:** the clearest catalog of slop signs, each paired with a fix; a five-line direction
  (product, character, world, moments, signature) with banned adjectives; a fixed order of passes
  (spacing, color, icons, copy, type, layout, details, visuals, motion); "do not replace removed
  decoration with new decoration"; the template test.
- **Weak for our purpose:** it pauses for user confirmation before every edit, which hurts
  non-interactive runs; the story-video feature needs Playwright and ffmpeg; its issue tracker
  reports a case where the story video invented a fake "before" screen.
- **Taken:** the signs catalog, rewritten, reorganized and extended in
  `skills/design-direction/references/ai-tells.md` (attribution at the end of that file); the
  character, world and signature lines of the direction card; the pass order in critique's polish
  mode; the template test. Unslop is by Damir Sokolovsky (@heydamir).

### anthropics/skills frontend-design (Apache-2.0)

- **Strong:** short; grounds design in the subject's world; a two-pass process (plan a compact
  token system, then review it against the brief before building); a calibration list of the
  current generated-design clusters, including the "over-corrected" ones (cream plus serif plus
  terracotta, black plus acid green, broadsheet hairlines); "spend your boldness in one place".
- **Weak for our purpose:** no checker and no measurable rules (contrast, scales); adjectives more
  than values.
- **Taken (ideas, own words, see NOTICE):** the plan-then-review-against-the-brief step (our
  template test runs on the direction card before code); the second-wave tells list; one bold
  move.

### addyosmani/agent-skills frontend-ui-engineering (MIT)

- **Strong:** engineering hygiene: verify with the project's own tooling instead of installing
  new tools; a table of AI defaults with the production alternative; accessibility basics
  (keyboard, labels, focus management, empty and error states); breakpoints to test.
- **Weak for our purpose:** design guidance stops at "use the project's palette"; nothing for
  greenfield pages with no design system.
- **Taken:** "verify with what the project has, say what you could not run"; the accessibility
  floor items; Tailwind-specific habits in `references/stacks.md`.

## Other material

- **Tailwind CSS default palette** (MIT, Tailwind Labs): the OKLCH values in
  `skills/design-direction/scripts/lib/tailwind-palette.mjs` were extracted from Tailwind CSS
  4.3.5's `theme.css` so slop-scan can resolve classes like `text-gray-400`.
- **Modern Font Stacks** (CC0): the system font stacks in `references/type-and-color.md` follow
  that project's stacks.
- **WCAG 2.2** (W3C): contrast formula and success criteria referenced in the critique rubric.

## What none of the sources had

- A dependency-free, offline static scanner that works on plain HTML, CSS, JSX/TSX, Tailwind
  classes, Vue, Svelte and Astro, computes real WCAG contrast ratios for the pairs it can resolve,
  and is unit-tested with fixtures (slop-scan).
- An A/B benchmark against the same model without the skill, with raw results committed
  (`evals/results/`).
- Explicit exceptions for when the skill must step back: user-requested looks, existing brands,
  small edits, and non-design tasks.

## Fraud and safety notes

We looked for inflated claims, phone-home installers and prompt-injection text in the skill files
we used. We found none in the parts we adapted. Factual notes: impeccable's launcher downloads a
platform binary on first run and verifies its checksum; taste-skill ships a Stop hook in its skill
frontmatter that runs a Node script at the end of each session; one issue in taste-skill reports
that two reference URLs in its `library/sites.json` were flagged by security scanners. None of
these mechanisms are part of design-taste.
