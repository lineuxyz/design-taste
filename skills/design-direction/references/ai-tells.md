# AI-look tells: catalog

Each entry: the tell, why it reads as generated, what to do instead, and how it is caught.
`scan: <id>` means slop-scan detects it; `eye` means you have to look.

None of these is forbidden. Each is a default that shows up regardless of the subject. When the
brief or the brand asks for one, it stops being a default and becomes a choice: build it well and
waive the scan rule with the reason.

## Color and surfaces

| Tell | Why it reads as generated | Instead | Caught by |
|---|---|---|---|
| Indigo to violet (or violet to pink) gradient on the hero, buttons or cards | The most common palette in generated UI; Tailwind's indigo-500 and violet-500 are the model's safe picks | A flat surface from a palette derived from the product's world; the accent used rarely | scan: purple-gradient |
| Indigo or violet as the only accent on a product with no purple in its brand | Same default, in solid form | An accent from the product's material, place or trade | scan: purple-accent |
| Gradient-filled headline or number (`background-clip: text`) | Decoration standing in for hierarchy | Solid ink; emphasis from size, weight, position | scan: gradient-text |
| Colored glow (`0 0 30px` violet shadow), neon borders | Light effects that mean nothing | Remove; one neutral offset shadow only where something floats | scan: glow |
| Blurred radial color blobs behind content | Filler that hides a lack of content | A plain surface, or one real image | eye |
| Frosted glass cards (`backdrop-filter: blur` on many surfaces) | Trend default; also hurts contrast and performance | Opaque surfaces with a hairline; blur only on a sticky header that overlaps content | scan: glassmorphism |
| Five near-identical tints for text (lavender-300, 400, 500...) | No decision about text roles | Three text roles from one ramp: ink, muted, faint (decorative only) | eye |
| Every element highlighted with the accent | Nothing can stand out when everything does | Accent on the primary action, the current selection, or the one number that matters | eye |
| Gray-400 or #999 body text on white | Looks "subtle" on a retina screen, fails WCAG (about 2.6:1 and 2.8:1) | The next darker step (gray-600 is about 7.6:1; #595959 is 7:1) | scan: low-contrast, likely-low-contrast |
| Pure black #000 on pure white for long reading, or #0B0B0B as "black" everywhere | Defaults without tuning | Ink tinted toward the world (warm #2b1d12, cool #14202b); still check 4.5:1 | eye |
| Dark mode because "tech", light mode because "friendly" | Theme picked by category | Theme picked by where and when people use it | eye |

## Typography

| Tell | Why | Instead | Caught by |
|---|---|---|---|
| Inter, Roboto, Arial, Poppins or the system stack as the only face | Nobody chose it; it is what loads when nothing is chosen | A family that matches the character (see type-and-color.md) | scan: default-type |
| Four or more families on one page | Indecision | One family, or two with clearly different jobs; mono only for code and figures | scan: too-many-fonts |
| Headings at weight 800 to 900 everywhere | Shouting instead of hierarchy | Size steps from a scale; 500 to 700 weight; a display face if more voice is needed | eye |
| Tracked uppercase eyebrow label above every heading (`uppercase tracking-widest text-xs`) | Template chrome that appears on every generated page | Let the heading carry itself; use a label only when it adds information (a date, a category) | scan: eyebrow-labels |
| One word of the headline in a different color, italic or gradient | A tic, not emphasis | Write a headline that does not need a highlighter | eye |
| Body text running 120+ characters per line | No measure set | `max-width: 60ch` to `75ch` | eye |
| Negative letter-spacing on small text | Copying display settings to body | Zero or slightly positive tracking below 20 px | eye |
| Mixed number formats ($48,210 next to $124,860.40), proportional figures in tables | Data typed by hand | One format, `tabular-nums` | eye |
| Monospace for labels to look "technical" | Costume | Mono only for code, data and measurements | eye |

## Layout and structure

| Tell | Why | Instead | Caught by |
|---|---|---|---|
| Centered hero, then three icon cards, then testimonials, then pricing trio, then "Ready to get started?" band | The landing-page kit; fits any product, so it says nothing about this one | Sections that come from the content: a menu board, a code diff, a case list, a map, a timeline. Cut sections with nothing specific to say | scan: template-layout |
| Everything centered | Easiest alignment, weakest reading line | Left-aligned text on a grid; center one or two short lines at most | eye |
| Identical cards in a grid as the page backbone | Cards are the lazy container | Vary shapes: a list, a table, a split, a full-bleed band, one large feature | eye |
| Cards inside cards | No hierarchy plan | One container level; group with space and hairlines | eye |
| Big number + small label + "+" stat row in the hero | The hero-metric template | A fact in the headline or subhead, if a real one exists | eye |
| Numbered markers (01 / 02 / 03) on content that is not a sequence | Decoration pretending to be structure | Numbers only for real steps or ranked items | eye |
| Same padding on everything, oversized | No spacing scale | A scale; tighter inside groups, wider between them | eye |
| Arbitrary values (`mt-[13px]`, `padding: 27px`) | Values typed until it looked right | Steps from the scale | eye |
| Floating pill navbar with blur, on every site | Trend copy | A navigation that fits the page: a plain bar, a side index, a footer-first menu for a one-pager | eye |

## Components and details

| Tell | Why | Instead | Caught by |
|---|---|---|---|
| `rounded-2xl` / 24 px radius on every element | Maximum rounding ignores hierarchy | A radius scale by element size, or square if the world is square | scan: radius-everywhere |
| `shadow-xl` / 40 px blur shadows under every card | Depth everywhere means no depth | Hairline borders, or one small shadow token for floating things | scan: heavy-shadows |
| One-sided colored border on rounded cards (left stripe) | A frequent generated "accent" | A full hairline, a tint, or a leading label | eye |
| "New", "Beta", "PRO" pills with sparkles | Decoration that claims novelty | Remove, or one quiet text badge if it is real | eye |
| Sparklines and mini bars added to every stat card | Fake richness | The number, its label, its change and what it compares to | eye |
| Chart with rainbow bars inside one series | Color without meaning | One accent on the bar that matters, neutral steps for the rest | eye |
| Logo as a gradient tile with a sparkle | The default "AI product" mark | The name set in the chosen face, plus a simple flat mark if there is one | eye |

## Icons and imagery

| Tell | Why | Instead | Caught by |
|---|---|---|---|
| Emoji as icons (rocket, lightning, lock, target, sparkles) in headings, buttons, feature cards, nav | Fastest icon available to a model; renders differently on every OS; screen readers read them aloud | One SVG icon set at one size and stroke, or no icon | scan: emoji-icons |
| Icons in many sizes, strokes and colors | No icon system | One size (16 to 20 px in UI), one stroke, text color | eye |
| Glossy 3D blobs, orbs, nebulas, glowing brains, circuit lines | Says nothing about the product | The product itself: its UI in HTML, its object, its place, its work | eye |
| Stock photo of people pointing at laptops | Generic | Photos of the actual thing; or an honest placeholder box naming the photo needed | eye |
| Images without `alt` | Missing semantics | Describe what the image shows, or `alt=""` for decoration | scan: img-alt |

## Copy and content honesty

| Tell | Instead | Caught by |
|---|---|---|
| "Unlock your potential", "Supercharge your workflow", "Elevate your X", "Take X to the next level" | Say what the product does, for whom | scan: cliche-copy |
| "Seamless", "effortless", "cutting-edge", "next-generation", "world-class", "best-in-class", "revolutionize", "reimagined", "game-changer" | The concrete property: "syncs in under a second", "one form, two minutes" | scan: cliche-copy |
| "In today's fast-paced world", "Whether you're a X or a Y", "Say goodbye to X" | Start with the fact | scan: cliche-copy |
| "Trusted by 10,000+ teams", "Join 50,000 users", "10x faster", five stars with no source | Use real, sourced proof, or leave it out. Never invent it | scan: unsourced-claims |
| Testimonials from "John Doe, CEO at Acme" | Real quotes with permission, or no testimonial section | scan: placeholder-copy |
| Lorem ipsum, "[Your company]", "Feature one" | Plausible content for this product that makes no checkable claim | scan: placeholder-copy |
| "Get started", "Learn more", "Submit" on every button | Verb plus object: "Book a table", "Download the CSV" | eye |
| Exclamation marks in buttons and headings ("Join now!") | Plain statements | scan: shouty-copy |
| "Welcome back, Sam! 👋" as a page title | The page or period as the title: "March ledger" | scan: cliche-copy, emoji-icons |
| Trailing periods on labels and buttons | None on short strings | eye |
| Changes with no reference ("+12%") | "+12% vs February" | eye |

## Motion

| Tell | Instead | Caught by |
|---|---|---|
| Fade-and-slide-up on every section as it scrolls in | One orchestrated moment, or none | eye |
| `animate-bounce` arrows, `animate-ping` dots, floating cards, shimmer on headings | Static; motion only for live status or a change of state | scan: decorative-motion |
| `hover:scale-105` on every card, `transition-all` everywhere | A color or surface step on hover, a 1 to 2 px press; named properties | scan: decorative-motion, transition-all |
| Bouncy springs on simple UI | One ease-out curve, 120 to 200 ms for feedback | eye |
| Parallax and scroll-jacking | Normal scrolling | eye |
| Animations with no `prefers-reduced-motion` fallback | Wrap them in `@media (prefers-reduced-motion: no-preference)` | scan: reduced-motion |

## Accessibility tells that often come with the look

| Tell | Instead | Caught by |
|---|---|---|
| `outline: none` / `focus:outline-none` with nothing replacing it | `:focus-visible` outline, 2 px, offset 2 px, 3:1 against the background | scan: focus-visible |
| Light text on a light accent (white on lavender, lavender on violet) | Check 4.5:1; darken the surface or the text | scan: low-contrast |
| 16 to 20 px icon buttons | At least 24 x 24 px, 44 px on touch | scan: hit-target |
| Input with only a placeholder | A visible `<label>` | scan: form-label |
| Icon-only button with no name | `aria-label="Close"` | scan: button-name |
| Skipped heading levels, several `h1` | One `h1`, then in order | scan: heading-order |
| Missing `lang`, missing viewport meta | Add both | scan: document-basics |

## The second wave: tells of an over-corrected page

When a model is told "do not look like AI", it reaches for a new set of defaults. They are fine
when the brief calls for them, and generic when they appear for every brief:

- Warm cream background (around #F4F1EA), high-contrast serif display, terracotta or clay accent.
- Near-black background with one acid green or vermilion accent.
- Broadsheet layout: hairline rules everywhere, zero radius, dense newspaper columns.
- Monospace small labels, middle-dot meta strings ("A · B · C"), an arrow appended to every link.
- Grain and noise overlays, sketchy hand-drawn SVG illustrations.

The test is the same as for the first wave: would this choice change if the product changed? If
not, it is a default. Derive the next decision from the product's world instead.

## Template test (run it last)

Replace the product name with a competitor's. If the page still fits, push the direction harder in
three places: the copy (its nouns and its fact), the main visual (the real thing), and the
signature detail (one element only this product would have).

---

Parts of this catalog adapt the "signs of slop" list from unslop, Copyright (c) Damir Sokolovsky
(https://github.com/heydamir/unslop), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). Changes were made: the list was rewritten,
reorganized into tables, extended with new entries and mapped to slop-scan rules. See CREDITS.md
in the repository root for all sources.
