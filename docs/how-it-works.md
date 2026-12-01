# How it works

English | [Português](how-it-works.pt-BR.md) | [Español](how-it-works.es.md)

design-taste has two skills and one script. The skills change what the agent does before and
after it writes UI code. The script gives both skills a measurable check that does not depend on
the model's opinion of its own work.

## design-direction: decide, then build

```mermaid
flowchart TD
    A[UI request] --> B{Explicit look requested<br/>or existing brand?}
    B -- yes --> C[Use it as the direction.<br/>Keep the accessibility floor.<br/>Waive scan rules with the reason]
    B -- no --> D{Small edit to existing UI?}
    D -- yes --> E[Match surrounding code.<br/>No direction card]
    D -- no --> F[Read the brief: product, audience,<br/>primary action, real content]
    F --> G[Pick mode: Persuade, Operate,<br/>Read or Showcase]
    G --> H[Write the direction card:<br/>type, palette with contrast ratios,<br/>scales, layout, motion budget, signature]
    H --> I{Template test:<br/>would it fit a competitor?}
    I -- yes --> H
    I -- no --> J[Build: tokens, layout,<br/>components, copy, states]
    C --> J
    J --> K[Run slop-scan]
    K --> L{Findings?}
    L -- real problem --> J
    L -- deliberate choice --> M[Waive in file with reason]
    L -- none --> N[Render and look at 1440 and 390 px<br/>if a browser is available]
    M --> N
    E --> N
    N --> O[Report: direction, score,<br/>assumptions, what was not checked]
```

The direction card is the core idea. Models drift to the same page because every open choice
falls to the most common value: Inter, indigo, a centered hero, `rounded-2xl`. Writing the
choices down as values before the first line of code (a hex color with its contrast ratio, a
named typeface with a reason, a spacing scale) removes the open choices. The template test then
catches cards that are still generic.

The exceptions come first in the skill on purpose. A skill that pushes its taste over a user's
explicit request, restyles an existing brand, or turns a one-line fix into a redesign makes the
agent worse. The benchmark has cases for each of those.

## design-critique: measure, then judge

```mermaid
flowchart TD
    A[Review or polish request] --> B[Read the files.<br/>Run slop-scan --json.<br/>Render if possible]
    B --> C[State intent: product, audience,<br/>primary action, mode]
    C --> D[Score 8 dimensions 0-4<br/>with rubric anchors]
    D --> E[Findings P0-P3:<br/>where, evidence, exact fix]
    E --> F{Mode}
    F -- critique --> G[Report. No edits]
    F -- polish --> H[Fix in order: accessibility,<br/>hierarchy and spacing, color,<br/>type, copy, details, motion]
    H --> I[Re-run slop-scan,<br/>report before and after]
    F -- scoped --> J[Change only the named part]
```

Every finding needs a location, evidence and an exact fix. Contrast is computed with the WCAG
formula, not estimated. User-requested and brand choices are recorded as intentional and judged
on execution only.

## slop-scan

```mermaid
flowchart LR
    A[Files or folder] --> B[Collect .html .css .jsx .tsx<br/>.vue .svelte .astro<br/>skip node_modules, dist]
    B --> C[Extract: CSS rules, inline styles,<br/>class lists, tags, visible text]
    C --> D[Project context: CSS variables,<br/>page colors, font families]
    D --> E[29 rules:<br/>18 AI-look, 11 accessibility]
    E --> F[Waivers in comments,<br/>per file, and --ignore]
    F --> G[Score = 100 minus capped penalties]
    G --> H[Text or --json with waived and skipped.<br/>Exit 0 pass, 2 below threshold,<br/>1 error or nothing scanned]
```

What it reads:

- CSS from stylesheets, `<style>` blocks and inline `style` attributes, with `var()` resolved
  from `:root`, `html`, `body` and Tailwind v4 `@theme`.
- Tailwind classes, including variants (`md:`, `hover:`), opacity suffixes (`/50`) and arbitrary
  values (`bg-[#123456]`), resolved against the Tailwind v4 default palette.
- Tags and attributes for images, inputs, labels, buttons, headings and the document root.
- Visible text with scripts, styles and comments removed, for the copy rules.

What it cannot do:

- See the rendered page. Overlapping elements, text on images, real computed colors after the
  cascade, and layout at different widths need a browser.
- Know intent. A violet gradient for a synthwave festival that asked for one is correct; the scan
  flags it anyway, and the waiver records why it stays.
- Prove quality. A score of 100 means none of its patterns matched.

Each rule has a weight per finding and a cap, so one repeated problem cannot dominate the score.
`--list-rules` prints them all. The unit tests in `tests/slop-scan.test.mjs` cover every rule
with fixtures for both hits and near misses.

## Why two skills and not one

Building and reviewing trigger on different requests ("build a landing page" against "why does
this look cheap"), and they need different defaults: the builder must commit and act, the critic
must not edit unless asked. Both share one catalog of tells and one scanner, so they agree on what
counts as a problem. Install the pack as a whole; the critique skill reads the scanner and the
catalog from the design-direction folder next to it.
