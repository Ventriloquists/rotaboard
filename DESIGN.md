# Design

## Direction

Rotaboard is a focused character composer presented as a rotary instrument: a quiet paper-white canvas, a large dial cropped by the lower edge, and small metal details that make the wheel feel tactile without competing with the text.

## Palette and type

- **Paper:** `#f7f9fa` with white highlights.
- **Ink:** `#23313b` for primary text and `#66737b` for secondary text.
- **Metal:** `#c9d0d4` and `#98a4aa` for dial rings, ticks, and keycap borders.
- **Accent:** `#bd6347` / `#8d452f` for the selected character.
- **Typeface:** self-hosted Iosevka Slab, regular and bold, with system monospace fallbacks.

## Composition

Keep the brand and composer near the top, with a compact control guide between the text field and the dial. Center the dial on the viewport and anchor it to the bottom so only its upper half is visible. Place large characters along a circular track, with the selected character at the top; repeat the selection and its Unicode code point (or backspace action) in a large readout inside the wheel. Adapt the number of visible characters to the available radius rather than shrinking the type: typically 9–11 on phones and 21 on a 1280px desktop.

The dial uses concentric enamel-like rings, fine tick marks, restrained shadows, and a single warm selection accent. The transcript remains a simple, readable white panel; controls use small keycaps and direct direction labels.

## Interaction and motion

Left/right Shift or left/right arrow keys rotate the selection. Press both keys from either pair together to commit the selected character; other direct text entry is blocked. To the left of `A`, descend through ASCII to space, then a terminal backspace. To the right, continue through `Z`, then generate Unicode characters.

After a 500ms hold, integrate a quadratic speed ramp from 3 to 48 characters per second over six seconds, independent of OS key repeat or frame rate. A 90ms chord grace period prevents a paired press from rotating first. Release or window blur stops the input.

Animate angular position rather than Cartesian endpoints: buffer incoming and outgoing characters below the clipped stage so they rotate into and out of view. Spacebar lowers the whole mechanism, resets it to `A` while hidden, then raises it again; text is preserved. Respect reduced motion by applying selection and reset immediately.

At narrow widths, preserve the same hierarchy, use fewer large characters, and keep the page usable from 320px wide. Keep the text panel above the wheel even on short screens, allowing vertical scrolling instead of overlap.

## Assets

Font files and their SIL Open Font License are stored in `public/fonts/`.
