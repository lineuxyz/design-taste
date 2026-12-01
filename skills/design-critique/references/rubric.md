# Critique rubric

## Score anchors (0 to 4 per dimension, 32 total)

A 4 means genuinely excellent for this product, not "nothing is broken". Most competent pages land
at 2 or 3. Give the reason for every score in one line.

| Dimension | 0 | 2 | 4 |
|---|---|---|---|
| **1. Direction and distinctiveness** | Template kit: indigo gradient, default font, emoji icons, stock copy; fits any product | Some decisions are visible, but several defaults remain (font, layout skeleton, accent) | Every major choice traces to the product's world; passes the template test; one memorable move |
| **2. Hierarchy and layout** | No clear primary element; everything centered or equal; sections are the same card grid | Clear h1 and primary action, but sections repeat one shape or compete | One focal point per screen; section shapes follow content; alignment on a grid; reading order obvious |
| **3. Typography** | Default family, weights 800+ everywhere, no scale, lines over 100 characters | Chosen family, but the scale is loose or the measure, tracking or numerals are off | Families fit the character; a consistent scale; 60 to 75 ch measure; tabular figures where numbers align |
| **4. Color and contrast** | Text fails 4.5:1; many accents; gradients and glows as decoration | Passing contrast, but the palette is generic or the accent is overused | Palette derived from the world; one accent used with intent; all text pairs pass with margin |
| **5. Spacing and rhythm** | Arbitrary values; groups not separated; uneven card padding | A scale exists but is applied loosely | One scale; tight inside groups, wide between them; equal things equal |
| **6. Copy and content honesty** | Hype phrases, invented metrics or testimonials, placeholder names, vague buttons | Plain but generic; buttons partly specific | Product's own nouns; one hard fact up front; verb-plus-object buttons; every claim real |
| **7. Interaction states and motion** | No hover or focus states, or motion everywhere (bounce, fade-up on every section) | States exist but are inconsistent; some decorative motion | Every interactive element has hover, focus-visible, active and disabled states; motion limited to feedback and one moment; reduced motion respected |
| **8. Accessibility** | Several P0 issues (unlabeled inputs, no focus, failing body text) | Minor gaps (a heading skip, one small target, a missing alt) | Passes the checklist below as far as source and render can show |

## Severity

| Level | Meaning | Examples |
|---|---|---|
| **P0** | Blocks use or excludes people | Body text below 4.5:1, focus indicator removed, unlabeled form fields, icon-only buttons with no name, content hidden under reduced motion, horizontal scroll at 320 px |
| **P1** | Undermines trust or the main task | Testimonials or metrics that look invented or have no source (flag and ask; do not delete), the primary action unclear or repeated, the page reads as a template for any product, broken layout at one width |
| **P2** | Visible quality problem | Default type, purple gradient as decoration, inconsistent radius and spacing, generic copy, decorative motion |
| **P3** | Refinement | Number formatting, tracking on small text, a hover state that could be quieter |

## Accessibility checklist (WCAG 2.2, level AA unless marked)

| Check | Criterion | How to verify from source |
|---|---|---|
| Text contrast 4.5:1, large text 3:1 | 1.4.3 Contrast (Minimum) | Compute the ratio for each text color on its surface; include placeholder text and text on buttons |
| UI component and focus indicator contrast 3:1 | 1.4.11 Non-text Contrast | Input borders, focus rings, icons that carry meaning, against adjacent colors |
| Visible keyboard focus | 2.4.7 Focus Visible | No `outline: none` / `outline-none` without a `:focus-visible` replacement |
| Focus not hidden by sticky headers or overlays | 2.4.11 Focus Not Obscured (Minimum) | `scroll-padding-top` equal to a sticky header's height |
| Targets at least 24 x 24 CSS px (44 x 44 recommended on touch, 2.5.5 is AAA) | 2.5.8 Target Size (Minimum) | Height and width of buttons, icon buttons, inline links in dense lists |
| Text alternatives | 1.1.1 Non-text Content (A) | `alt` on every `img`, `alt=""` for decoration, names on SVG icons that act as content |
| Structure in markup | 1.3.1 Info and Relationships (A) | Landmarks, lists as `ul/ol`, tables with `th`, headings in order |
| Labels | 3.3.2 Labels or Instructions (A), 2.5.3 Label in Name (A) | Every input has a visible label; a placeholder is not a label |
| Names on controls | 4.1.2 Name, Role, Value (A) | Icon-only buttons have `aria-label`; custom controls use real elements or correct roles |
| Keyboard | 2.1.1 Keyboard (A) | Actions on `button`/`a`, not `div onClick` |
| Color is not the only signal | 1.4.1 Use of Color (A) | Errors and states also use text or icons |
| Page language | 3.1.1 Language of Page (A) | `<html lang>` |
| Reflow at 320 px | 1.4.10 Reflow | No fixed widths wider than the viewport; viewport meta present |
| Moving content can be paused | 2.2.2 Pause, Stop, Hide (A) | Loops longer than 5 s have a control |
| Reduced motion respected | 2.3.3 Animation from Interactions (AAA), and good practice at AA | `@media (prefers-reduced-motion)` or `motion-safe:` / `motion-reduce:` |

## Contrast math

Ratio = (L1 + 0.05) / (L2 + 0.05), L1 the lighter relative luminance. Relative luminance =
0.2126 R + 0.7152 G + 0.0722 B with each channel linearized: c / 12.92 if c <= 0.03928, else
((c + 0.055) / 1.055)^2.4, channels on a 0 to 1 scale. Composite translucent colors over their
background before computing.

Reference points on white: #767676 is 4.54:1 (passes), #777777 is 4.48:1 (fails), #999999 is
2.85:1, Tailwind gray-400 is about 2.5 to 2.6:1, gray-500 about 4.8:1, gray-600 about 7.5:1.

## Writing fixes

- Give the value: "`color: #9ca3af` -> `#4b5563` (2.54:1 -> 7.56:1 on #ffffff)".
- Give the place: file and line, or a selector, or the element and its text.
- One root cause, one finding: twelve cards with the same emoji problem are one finding with a
  count.
- Order by severity, then by how much of the page it affects.
