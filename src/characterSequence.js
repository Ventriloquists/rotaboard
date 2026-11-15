export const INITIAL_INDEX = 0
export const SPACE_INDEX = -33
export const BACKSPACE_INDEX = SPACE_INDEX - 1
const INITIAL_CODE_POINT = 0x41
const UNICODE_INDEX = 0x7e - INITIAL_CODE_POINT + 1
const UNICODE_START = 0x100
const BEFORE_SURROGATES = 0xd800 - UNICODE_START
export const LAST_INDEX = UNICODE_INDEX + 0x110000 - UNICODE_START - 0x800 - 1

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

export function clampIndex(index) {
  return Math.max(BACKSPACE_INDEX, Math.min(LAST_INDEX, index))
}

export function entryAt(index) {
  const boundedIndex = clampIndex(index)
  if (boundedIndex === BACKSPACE_INDEX) {
    return { kind: 'backspace', glyph: '⌫', label: 'Backspace', code: 'DELETE', text: '' }
  }

  const offset = boundedIndex - UNICODE_INDEX
  const codePoint = boundedIndex < UNICODE_INDEX
    ? INITIAL_CODE_POINT + boundedIndex
    : offset < BEFORE_SURROGATES
      ? UNICODE_START + offset
      : 0xe000 + offset - BEFORE_SURROGATES
  const text = String.fromCodePoint(codePoint)

  return {
    kind: 'character',
    glyph: codePoint === 0x20 ? '␣' : text,
    label: codePoint === 0x20 ? 'Space' : text,
    code: `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`,
    text,
  }
}

export function applyEntry(text, entry) {
  if (entry.kind !== 'backspace') return text + entry.text
  let lastStart = 0
  for (const segment of graphemes.segment(text)) lastStart = segment.index
  return text.slice(0, lastStart)
}

export function countCharacters(text) {
  return Array.from(graphemes.segment(text)).length
}
