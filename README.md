# Rotaboard

Compose text on a rotary character wheel. Press `Left Shift` or `←` to rotate
backward, and `Right Shift` or `→` to rotate forward. Press both Shift keys or
both arrows together to add the selected character.

Tap to move one position. Hold either side for 500ms to start spinning; speed
builds gently, then ramps up to a capped cruising speed. Release to stop.
Press `Space` to lower the wheel and return it to `A`, without clearing your text.

To the left of `A`, the sequence descends through ASCII punctuation to space
(`␣`), followed by a terminal backspace (`⌫`). Commit space to insert a space,
or backspace to remove the last complete character, including a Unicode
grapheme. There is nothing further left of backspace. To the right, `A`–`Z`
continue into generated Unicode starting at `U+0100`, skipping surrogates.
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
- `npm test` checks the character sequence, key timing, hold acceleration, and arc geometry.
- `npm run build` creates a production build in `dist`.
- `npm run preview` serves the production build locally.
