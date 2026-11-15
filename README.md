# Rotaboard

Compose text on a rotary character wheel. Press `Left Shift` or `←` to rotate
backward, and `Right Shift` or `→` to rotate forward. Press both Shift keys or
both arrows together to add the selected character.

The first position moves immediately on keydown; releasing does not move again.
If both keys of a pair arrive within 90ms, the initial move is undone before
committing the original selection. A chord after that window commits the current
selection and stops spinning until both keys are released.

Hold either side for 220ms to start spinning; speed
builds gently, then ramps up to a capped cruising speed. Release to stop.
Spinning starts at 8 characters per second and accelerates to 48 over six seconds.
Press `Space` to lower the wheel and return it to `A`, without clearing your text.

To the left of `A`, the sequence descends through ASCII punctuation to space
(`␣`), followed by a terminal backspace (`⌫`). Commit space to insert a space,
or backspace to remove the last complete character, including a Unicode
grapheme. There is nothing further left of backspace. To the right, printable
ASCII continues in code-point order through `Z`, punctuation, lowercase `a`–`z`,
and the final punctuation through `~`. After tilde, the Unicode segment retains
its existing start at `U+0100` and skips surrogate code points.
Unassigned characters may use the system font fallback or appear as missing
glyphs. The visible arc adapts to the screen so letters stay large.

## Requirements

- Node.js `^20.19.0` or `>=22.12.0`

## Getting started

```sh
npm install
npm run dev
```

## Scripts

- `npm run dev` starts the development server.
- `npm test` checks the character sequence, key timing, hold acceleration, arc geometry, and deployment metadata.
- `npm run build` creates a production build in `dist`.
- `npm run preview` serves the production build locally.
- `npm run assets:generate` regenerates the checked-in icons and social card from the original SVG artwork.

## Publishing

Vite uses `base: './'`, so scripts, styles, fonts, icons, and the manifest work at
the domain root or a subpath without rebuilding. Serve directory URLs with a
trailing slash, or load `index.html` directly.

### Icons and social previews

Original Rotaboard artwork is in `assets/brand/`. The Sharp-based asset generator
produces an SVG favicon, multi-size ICO, PNG favicon, Apple touch icon, app icons,
and a 1200 by 630 PNG social card in `public/`. Regular builds copy these committed
assets without regenerating them. The manifest provides install/home-screen
branding, not offline support.

The initial HTML includes description, Open Graph, Twitter large-card metadata,
image alt text, and WebApplication structured data. Production builds default to
`https://ventriloquists.ai/rotaboard/` for the canonical URL, `og:url`, absolute
social-image URLs, and matching structured data, without requiring environment
variables. This default applies only when Vite's command is `build` and its mode
is `production`; development servers, tests, and non-production builds omit the
canonical URL and use relative social-image references.

An explicit `SITE_URL` environment variable or ignored `.env.local` value still
overrides the metadata URL in any mode. Supply a complete deployment URL including
its subpath. Do not use a preview URL as the production canonical URL. Public
hosting is needed for external social previews; individual platforms may cache
earlier cards.
