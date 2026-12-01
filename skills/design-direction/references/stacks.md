# Putting the direction card into code

The card's values become tokens once, in one place. Components read tokens; they never hold raw
hex values or one-off pixel sizes.

## Plain HTML and CSS

```css
/* Direction: bike repair co-op. Character: greasy, practical, communal. */
:root {
  --bg: #eef0f2; --surface: #e1e5e9; --ink: #15191d; --muted: #4a535c;
  --accent: #f5c518; --accent-ink: #15191d; --line: rgb(21 25 29 / 0.12);
  --font-display: 'Archivo', 'Arial Narrow', sans-serif;
  --font-text: 'Public Sans', system-ui, sans-serif;
  --step-0: 1.0625rem; --step-1: 1.33rem; --step-2: 1.66rem; --step-3: 2.07rem; --step-4: clamp(2.5rem, 1.5rem + 4vw, 4.5rem);
  --space-1: 4px; --space-2: 8px; --space-3: 16px; --space-4: 24px; --space-5: 40px; --space-6: 64px; --space-7: 96px;
  --radius-control: 6px; --radius-card: 10px;
  --ease-out: cubic-bezier(0.2, 0, 0, 1);
}
body { background: var(--bg); color: var(--ink); font: 400 var(--step-0)/1.6 var(--font-text); }
:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
@media (prefers-reduced-motion: no-preference) {
  .button { transition: background-color 150ms var(--ease-out), transform 150ms var(--ease-out); }
}
```

## Tailwind CSS v4 (CSS-first config)

```css
@import "tailwindcss";
@theme {
  --font-display: "Archivo", "Arial Narrow", sans-serif;
  --font-sans: "Public Sans", system-ui, sans-serif;   /* replaces the default font-sans */
  --color-concrete: #eef0f2; --color-ink: #15191d; --color-steel: #4a535c; --color-signal: #f5c518;
  --radius-control: 6px; --radius-card: 10px;
}
```

Then `bg-concrete text-ink font-display rounded-card`. Keep the default palette for one-off
utilities, but build the page from the named tokens.

## Tailwind CSS v3 (`tailwind.config.js`)

```js
export default {
  theme: {
    extend: {
      fontFamily: { display: ['Archivo', 'Arial Narrow', 'sans-serif'], sans: ['Public Sans', 'system-ui', 'sans-serif'] },
      colors: { concrete: '#eef0f2', ink: '#15191d', steel: '#4a535c', signal: { DEFAULT: '#f5c518', ink: '#15191d' } },
      borderRadius: { control: '6px', card: '10px' },
    },
  },
};
```

### Tailwind habits that produce the AI look

| Habit | Replace with |
|---|---|
| `bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500` | `bg-<token>`; a gradient only if it depicts something |
| `bg-clip-text text-transparent` on headings | `text-<ink token>` |
| `rounded-2xl shadow-xl` on every card | `rounded-card border border-black/10`, or one shadow token |
| `backdrop-blur-lg bg-white/10` cards | Opaque `bg-<surface token>` |
| `uppercase tracking-widest text-xs` above headings | Remove, or a sentence-case label that carries information |
| `text-gray-400` for body copy on white | `text-gray-600` or a muted token checked at 4.5:1 |
| `hover:scale-105 transition-all` | `transition-colors` plus a color or surface step |
| `animate-bounce`, `animate-ping` on decoration | Nothing; keep `animate-spin` for real loading states |
| `focus:outline-none` alone | `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-<accent>` |
| Motion utilities without guards | `motion-safe:transition-colors`, `motion-reduce:transition-none` |

## React, Next.js

- Tokens live in global CSS or the Tailwind theme, not in component files.
- `next/font/google` loads the chosen families: `const display = Archivo({ subsets: ['latin'], variable: '--font-display' })`.
- Icons from one library (`lucide-react`, `@heroicons/react`, `@phosphor-icons/react`), one size
  prop for the whole app. Icon-only buttons get `aria-label`.
- Use real elements: `<button>` for actions, `<a href>` for navigation, `<label htmlFor>` for
  fields. `<div onClick>` breaks keyboard access.

## Vue and Svelte

- Global tokens in `:root` (a base stylesheet imported once); scoped styles read `var(--token)`.
- Do not redefine colors inside each component's `<style scoped>`; that is how palettes drift.
- The same focus, label and alt rules apply; `v-for` lists of icon buttons each need a name.

## Existing design systems (MUI, Chakra, shadcn/ui, Bootstrap)

- Change the theme, not every component: palette, typography, shape (radius) and shadows are
  theme keys in all of them.
- shadcn/ui ships CSS variables (`--primary`, `--radius`, `--background`); set them from the card.
  Its untouched default theme is one of the most recognizable generated looks.
- Keep the library's accessibility behavior (focus traps, ARIA). Restyle, do not rebuild.
