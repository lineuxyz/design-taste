# Type and color

How to turn the direction card's character words into a typeface pairing, a palette with
measured contrast, and scales. The examples show the shape of an answer. Do not reuse them as
they are: two products should not end up with the same card.

## 1. Type pairings by character

All families below are on Google Fonts under the SIL Open Font License unless noted. Pick by the
character words, then check the face has the weights and the language coverage you need.

| Character | Display | Text | Notes |
|---|---|---|---|
| Craft, food, local trade (bakery, roaster, florist, barber) | Caprasimo, Young Serif, Bricolage Grotesque, Archivo (wide) | Work Sans, Instrument Sans, Figtree | A sans display is as valid as a serif here; keep the text face plain |
| Warm editorial, recipes, small publishers | Newsreader, Alegreya | Alegreya Sans, Source Sans 3 | Alegreya pair shares proportions |
| Law, advisory, insurance, public sector | Source Serif 4, Libre Caslon Text, EB Garamond | Public Sans, Libre Franklin, Hanken Grotesk | Steady, plain; avoid flourishes |
| Banking and fintech (Operate) | none, or Source Serif 4 for page titles | IBM Plex Sans, Public Sans, Red Hat Text | Tabular numerals matter more than the display face |
| Developer tools, infrastructure | Schibsted Grotesk, Martian Mono (sparingly) | IBM Plex Sans, Hanken Grotesk | Mono (JetBrains Mono, IBM Plex Mono) for code only |
| Industrial, hardware, sport, logistics | Archivo (wide or condensed widths), Big Shoulders Display, Barlow Condensed | Archivo, Barlow | Width contrast does the work |
| Fashion, galleries, architecture, portfolios | Instrument Serif, Bodoni Moda, Gloock | Instrument Sans, Albert Sans | High contrast display, set large and sparse |
| Playful consumer, kids, games | Bricolage Grotesque, Rubik, Baloo 2 | Figtree, Nunito Sans | Round or quirky display, plain text |
| Health, care, accessibility-first services | Atkinson Hyperlegible, Lexend | Atkinson Hyperlegible, Source Sans 3 | Legibility is the character |
| Science, research, data publishing | Literata, Spectral | IBM Plex Sans, Source Sans 3 | Pair a reading serif with a technical sans |

Families that generated pages already reach for on almost every brief: Inter, Poppins,
Montserrat, Space Grotesk, Playfair Display, Outfit, DM Sans, Plus Jakarta Sans. Pages built with
this skill drift to a second set: Fraunces or Newsreader on a cream background. Treat those the
same way. They are good
typefaces. Use one only when you can say why it fits this product better than the table's
options; otherwise it reads as the default.

### No web fonts allowed (offline, privacy, performance budgets)

Use a system stack with a character instead of the bare `system-ui`. These stacks follow the
public-domain Modern Font Stacks project:

```css
--font-transitional: Charter, 'Bitstream Charter', 'Sitka Text', Cambria, serif;
--font-old-style: 'Iowan Old Style', 'Palatino Linotype', 'URW Palladio L', P052, serif;
--font-humanist: Seravek, 'Gill Sans Nova', Ubuntu, Calibri, 'DejaVu Sans', source-sans-pro, sans-serif;
--font-industrial: Bahnschrift, 'DIN Alternate', 'Franklin Gothic Medium', 'Nimbus Sans Narrow', sans-serif-condensed, sans-serif;
--font-didone: Didot, 'Bodoni MT', 'Noto Serif Display', 'URW Palladio L', P052, Sylfaen, serif;
--font-code: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, Consolas, 'DejaVu Sans Mono', monospace;
```

### Loading

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;700&family=Public+Sans:wght@400;600&display=swap" rel="stylesheet">
```

Load only the weights you use (two or three). Self-host in production when privacy rules require
it.

## 2. Type scale

| Ratio | Use | Steps from 16 px |
|---|---|---|
| 1.2 | Operate surfaces, dense UI | 13.3, 16, 19.2, 23, 27.6, 33.2 |
| 1.25 | Most marketing and reading pages | 12.8, 16, 20, 25, 31.3, 39, 48.8, 61 |
| 1.333 | Editorial, expressive display | 12, 16, 21.3, 28.4, 37.9, 50.5, 67.3 |

Fluid display size without media queries: `font-size: clamp(2.5rem, 1.5rem + 4vw, 4.5rem);`.
Line-height falls as size grows: body 1.5 to 1.65, subheads 1.25 to 1.35, display 0.95 to 1.15.

## 3. A palette from the product's world

1. Name two or three materials, places or tools from the world (a bike co-op: concrete floor,
   signal-yellow tool wall; a CI tool: terminal at night, amber warning lamp; a law firm: paper, ink, green
   ledger cloth).
2. **Neutral ramp.** Take the hue of the main material and build five steps with very low chroma
   (in OKLCH, chroma 0.005 to 0.03): background, surface, border, muted text, ink. The neutrals
   carry the world quietly.
3. **Accent.** One saturated color from the world. Use it for the primary action, the current
   selection or the one figure that matters. Not for decoration.
4. **Semantic colors** (error, success, warning) only where they mean something, tuned to sit in
   the palette.
5. **Check every text pair** (below) and adjust lightness, not hue, until it passes.

OKLCH makes step 5 easy: keep `h` and `c`, move `L`.

```css
--accent: oklch(52% 0.15 40);        /* oven brick */
--accent-hover: oklch(46% 0.15 40);  /* same hue, darker */
```

### Worked examples (shape only, do not copy)

| World | bg | surface | ink | muted | accent | accent ink | Ratios |
|---|---|---|---|---|---|---|---|
| Bike repair co-op | #eef0f2 | #e1e5e9 | #15191d | #4a535c | #f5c518 | #15191d | ink/bg 15.5, muted/bg 6.9, ink on accent 10.8; accent/bg is 1.4, so the yellow is only a fill behind dark text, never text on the page |
| CI tool, night shift | #0e1116 | #161b22 | #e6e8eb | #9aa4b2 | #f2b84b | #1a1204 | ink/bg 15.4, muted/bg 7.5, ink on accent 10.4 |
| Family law firm | #fbfbf8 | #f1f0ea | #1c2430 | #4d5866 | #1f4d3a | #ffffff | ink/bg 15.1, muted/bg 7.0, white on accent 9.6 |

## 4. Contrast math

WCAG 2.x contrast ratio = (L1 + 0.05) / (L2 + 0.05), where L1 is the relative luminance of the
lighter color and L2 of the darker. Relative luminance = 0.2126 R + 0.7152 G + 0.0722 B, with
each sRGB channel c (0 to 1) linearized as c / 12.92 if c <= 0.03928, else ((c + 0.055) / 1.055)^2.4.

Requirements (WCAG 2.2 AA):

| What | Minimum |
|---|---|
| Body text, placeholder text, small labels | 4.5:1 |
| Large text: 24 px and up, or 18.66 px (14 pt) bold and up | 3:1 |
| Focus indicators, input borders, icons that carry meaning | 3:1 against adjacent colors |
| Disabled controls, pure decoration, logos | no requirement |

Quick reference on white (#ffffff) and on near-black (#111111):

| Gray | On white | On #111 |
|---|---|---|
| #999999 | 2.85 (fails) | 6.63 |
| #888888 | 3.54 (large only) | 5.33 |
| #767676 | 4.54 (passes) | 4.16 (fails) |
| #6b7280 (Tailwind v3 gray-500) | 4.83 | 3.91 |
| #595959 | 7.00 | 2.70 |
| #4b5563 (Tailwind v3 gray-600) | 7.56 | 2.50 |

Tailwind gray-400 (#9ca3af in v3) on white is 2.54:1. It is the most common failing text color in
generated UI.

Translucent text (`rgba`, `/60` opacity classes) is composited over its background first; a 60%
white on a mid-tone photo can drop below 3:1. Text on images needs a solid or scrimmed area
behind it, checked at the lightest part of the image.

slop-scan computes these ratios for pairs it can resolve (`color` and `background` in the same
rule or inline style, or `text-*` and `bg-*` classes on the same element) and estimates muted gray
text against the page background.

## 5. Spacing, radius, depth

- Spacing scale on a 4 px base: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Dense UI uses the lower
  half; marketing sections breathe with the upper half.
- Radius by element size: inputs and buttons 4 to 8 px, cards 8 to 14 px, sheets and modals 12 to
  20 px. Inner radius = outer radius minus the padding between them (never below 4 px). Zero
  radius is a valid direction for print-like or industrial worlds.
- Depth: pick hairline borders (1 px, ink at 8 to 14% opacity) or one shadow token
  (`0 1px 2px rgb(0 0 0 / 0.06), 0 4px 12px rgb(0 0 0 / 0.06)`), not both on the same card.

## 6. Motion budget

| Kind | Duration | Easing | Notes |
|---|---|---|---|
| Hover, press, focus feedback | 120 to 180 ms | ease-out, `cubic-bezier(0.2, 0, 0, 1)` | Color, background, 1 to 2 px transform |
| Element entering (menu, toast) | 180 to 260 ms | ease-out | From near its origin, a few px |
| Element leaving | 120 to 180 ms | ease-in | Faster than entering |
| One page-load sequence | 600 ms total at most | ease-out | Optional; the page must read before it ends |

Animate only `transform` and `opacity` (and color properties). Never width, height, top, left or
margin. Anything that loops longer than 5 seconds needs a pause control (WCAG 2.2.2). Under
`prefers-reduced-motion: reduce`, remove movement and keep the content visible.
