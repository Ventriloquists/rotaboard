import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BACKSPACE_INDEX, LAST_INDEX, SPACE_INDEX, applyEntry, clampIndex, entryAt,
} from './characterSequence.js'
import { createWheelInput, holdDistance } from './wheelInput.js'
import { wheelGeometry, wheelSlots } from './wheelGeometry.js'

function keyboard(initialIndex = 0) {
  let time = 0
  let index = initialIndex
  let nextFrame = 0
  const callbacks = new Map()
  const steps = []
  const committedIndices = []
  let commits = 0
  let resets = 0
  const controller = createWheelInput({
    now: () => time,
    requestFrame: (callback) => {
      callbacks.set(++nextFrame, callback)
      return nextFrame
    },
    cancelFrame: (id) => callbacks.delete(id),
    onStep: (delta) => {
      steps.push(delta)
      const previousIndex = index
      index = clampIndex(index + delta)
      return index - previousIndex
    },
    onCommit: () => {
      commits += 1
      committedIndices.push(index)
    },
    onReset: () => { resets += 1 },
  })
  return {
    controller,
    steps,
    committedIndices,
    get index() { return index },
    get commits() { return commits },
    get resets() { return resets },
    down(code, repeat = false) {
      controller.keyDown({ code, key: code === 'Space' ? ' ' : '', repeat,
        preventDefault() {}, stopPropagation() {} })
    },
    up(code) {
      controller.keyUp({ code, preventDefault() {}, stopPropagation() {} })
    },
    at(timestamp) {
      time = timestamp
      const current = [...callbacks.values()]
      callbacks.clear()
      current.forEach((callback) => callback(time))
    },
  }
}

test('ASCII descends to space then terminal backspace, with no left wrap', () => {
  assert.equal(entryAt(0).text, 'A')
  assert.equal(entryAt(-1).text, '@')
  assert.equal(entryAt(SPACE_INDEX).text, ' ')
  assert.equal(entryAt(BACKSPACE_INDEX).kind, 'backspace')
  assert.equal(clampIndex(-5000), BACKSPACE_INDEX)
  assert.equal(entryAt(BACKSPACE_INDEX - 1).kind, 'backspace')
  for (let index = SPACE_INDEX; index <= 25; index += 1) {
    assert.equal(entryAt(index).text.codePointAt(0), 65 + index)
  }
})

test('printable ASCII continues after Z through lowercase and tilde', () => {
  for (let index = SPACE_INDEX; index <= 61; index += 1) {
    const entry = entryAt(index)
    const expected = String.fromCodePoint(65 + index)
    assert.equal(entry.text, expected)
    assert.equal(entry.glyph, expected === ' ' ? '␣' : expected)
    assert.equal(entry.code, `U+${(65 + index).toString(16).toUpperCase().padStart(4, '0')}`)
    assert.equal(applyEntry('', entry), expected)
  }
  assert.equal(entryAt(25).text + entryAt(26).text, 'Z[')
  assert.equal(entryAt(31).text + entryAt(32).text, '`a')
  assert.equal(entryAt(57).text + entryAt(58).text, 'z{')
})

test('Unicode continues after printable ASCII and skips surrogate code points', () => {
  assert.equal(entryAt(61).text, '~')
  assert.equal(entryAt(62).text, 'Ā')
  assert.equal(entryAt(62).code, 'U+0100')
  assert.equal(entryAt(62 + 0xd800 - 0x100).text.codePointAt(0), 0xe000)
  assert.equal(entryAt(LAST_INDEX).text.codePointAt(0), 0x10ffff)
  assert.equal(clampIndex(LAST_INDEX + 1), LAST_INDEX)
})

test('space inserts text and backspace deletes complete Unicode graphemes', () => {
  assert.equal(applyEntry('A', entryAt(SPACE_INDEX)), 'A ')
  for (const text of ['A😀', 'Ae\u0301', 'A👩‍💻']) {
    assert.equal(applyEntry(text, entryAt(BACKSPACE_INDEX)), 'A')
  }
  assert.equal(applyEntry('', entryAt(BACKSPACE_INDEX)), '')
})

test('initial keydown moves immediately, with no duplicate step on release or OS repeat', () => {
  const keys = keyboard()
  keys.down('ArrowRight')
  assert.deepEqual(keys.steps, [1])
  assert.equal(keys.index, 1)
  keys.down('ArrowRight', true)
  assert.deepEqual(keys.steps, [1])
  keys.at(30)
  keys.up('ArrowRight')
  assert.deepEqual(keys.steps, [1])
  keys.at(1000)
  assert.deepEqual(keys.steps, [1])
})

test('quick chords undo the immediate step and commit the original selection once', () => {
  for (const [left, right] of [
    ['ShiftLeft', 'ShiftRight'], ['ShiftRight', 'ShiftLeft'],
    ['ArrowLeft', 'ArrowRight'], ['ArrowRight', 'ArrowLeft'],
  ]) {
    const keys = keyboard()
    keys.down(left)
    assert.equal(Math.abs(keys.index), 1)
    keys.at(50)
    keys.down(right)
    keys.down(right, true)
    keys.at(2000)
    keys.up(left)
    keys.down(left)
    keys.up(left)
    keys.up(right)
    assert.equal(keys.commits, 1)
    assert.equal(keys.index, 0)
    assert.deepEqual(keys.committedIndices, [0])
    const afterChord = [...keys.steps]
    keys.at(2500)
    assert.deepEqual(keys.steps, afterChord)
    keys.down(left)
    keys.down(right)
    assert.equal(keys.commits, 2)
    assert.deepEqual(keys.committedIndices, [0, 0])
  }
})

test('quick chords at terminal boundaries do not undo a clamped, unapplied step', () => {
  for (const [initial, first, second] of [
    [BACKSPACE_INDEX, 'ShiftLeft', 'ShiftRight'],
    [LAST_INDEX, 'ArrowRight', 'ArrowLeft'],
  ]) {
    const keys = keyboard(initial)
    keys.down(first)
    assert.equal(keys.index, initial)
    keys.at(40)
    keys.down(second)
    keys.up(first)
    keys.up(second)
    assert.equal(keys.index, initial)
    assert.deepEqual(keys.committedIndices, [initial])
  }
})

test('hold starts at exactly 220ms with faster progression, then accelerates and stops', () => {
  const keys = keyboard()
  keys.down('ShiftRight')
  keys.at(90)
  assert.deepEqual(keys.steps, [1])
  keys.at(219)
  assert.deepEqual(keys.steps, [1])
  keys.at(220)
  assert.deepEqual(keys.steps, [1, 1])
  keys.at(345)
  assert.deepEqual(keys.steps, [1, 1, 1])
  keys.at(1220)
  const firstSecond = keys.steps.reduce((sum, step) => sum + step, 0)
  keys.at(2220)
  const secondSecond = keys.steps.reduce((sum, step) => sum + step, 0) - firstSecond
  assert.ok(secondSecond > firstSecond - 2)
  keys.up('ShiftRight')
  const stopped = [...keys.steps]
  keys.at(5000)
  assert.deepEqual(keys.steps, stopped)
  keys.down('ArrowLeft')
  const beforeBlur = [...keys.steps]
  keys.controller.clear()
  keys.up('ArrowLeft')
  keys.at(10000)
  assert.deepEqual(keys.steps, beforeBlur)
})

test('a chord just before the 220ms spin threshold cancels scheduled progression', () => {
  const keys = keyboard()
  keys.down('ShiftRight')
  keys.at(219)
  assert.deepEqual(keys.steps, [1])
  keys.down('ShiftLeft')
  keys.at(220)
  keys.at(1000)
  keys.up('ShiftLeft')
  keys.up('ShiftRight')
  assert.equal(keys.commits, 1)
  assert.deepEqual(keys.committedIndices, [1])
  assert.deepEqual(keys.steps, [1])
})

test('hold distance is frame-rate independent and capped at a usable maximum speed', () => {
  function run(frameMs) {
    const keys = keyboard()
    keys.down('ArrowRight')
    for (let time = 0; time < 8000; time += frameMs) keys.at(time)
    keys.at(8000)
    return keys.steps.reduce((sum, step) => sum + step, 0)
  }
  assert.equal(run(1000 / 60), run(1000 / 30))
  assert.equal(run(1000 / 144), run(1000 / 30))
  assert.equal(holdDistance(8000) - holdDistance(7000), 48)
})

test('committing during a hold cancels spinning until both keys release', () => {
  const keys = keyboard()
  keys.down('ArrowRight')
  keys.at(1200)
  const before = [...keys.steps]
  keys.down('ArrowLeft')
  keys.at(5000)
  keys.up('ArrowLeft')
  keys.at(6000)
  keys.up('ArrowRight')
  assert.equal(keys.commits, 1)
  assert.deepEqual(keys.steps, before)
})

test('space resets once, cancels held keys, and ignores OS repeat', () => {
  const keys = keyboard()
  keys.down('ShiftLeft')
  keys.at(100)
  keys.down('Space')
  keys.down('Space', true)
  keys.at(3000)
  keys.up('ShiftLeft')
  assert.equal(keys.resets, 1)
  assert.deepEqual(keys.steps, [-1])
})

test('opposing keys from different pairs pause without an acceleration catch-up', () => {
  const keys = keyboard()
  keys.down('ShiftRight')
  keys.down('ArrowLeft')
  keys.at(5000)
  keys.up('ArrowLeft')
  keys.at(5100)
  assert.deepEqual(keys.steps, [1, -1])
  assert.equal(keys.commits, 0)
  keys.at(5219)
  assert.deepEqual(keys.steps, [1, -1])
  keys.at(5220)
  assert.deepEqual(keys.steps, [1, -1, 1])
})

test('ratchets share letter angles in motion and align with the pin at every settled index', () => {
  for (const [width, height] of [[320, 250], [390, 450], [768, 650], [1280, 430]]) {
    const geometry = wheelGeometry(width, height)
    for (const position of [BACKSPACE_INDEX, -2, -1.25, 0, 0.4, 14, 92]) {
      const slots = wheelSlots(position, geometry, BACKSPACE_INDEX, LAST_INDEX)
      for (const slot of slots) {
        assert.ok(Math.abs(slot.x / geometry.trackRadius - slot.tickX / geometry.tickRadius) < 1e-12)
        assert.ok(Math.abs((slot.y - geometry.centerOffset) / geometry.trackRadius
          - (slot.tickY - geometry.centerOffset) / geometry.tickRadius) < 1e-12)
      }
      if (Number.isInteger(position)) {
        const selected = slots.find((slot) => slot.index === position)
        assert.equal(selected.tickX, 0)
        assert.equal(selected.tickY, geometry.centerOffset - geometry.tickRadius)
      }
    }
  }
})

test('selection pin dimensions grow in proportion to the responsive wheel radius', () => {
  const small = wheelGeometry(320, 250)
  const large = wheelGeometry(1280, 430)
  assert.ok(large.pinLength > small.pinLength)
  assert.ok(large.pinWidth > small.pinWidth)
  assert.ok(Math.abs(large.pinLength / small.pinLength - large.radius / small.radius) < 1e-12)
  assert.ok(Math.abs(large.pinWidth / small.pinWidth - large.radius / small.radius) < 1e-12)
})

test('responsive arc uses fewer, larger glyphs and buffers below the viewport', () => {
  const mobile = wheelGeometry(320, 400)
  const desktop = wheelGeometry(1280, 430)
  assert.ok(mobile.halfCount < desktop.halfCount)
  assert.ok(mobile.fontSize >= 27)
  for (const geometry of [mobile, desktop]) {
    const slots = wheelSlots(0, geometry, BACKSPACE_INDEX, LAST_INDEX)
    assert.ok(slots[0].y > geometry.fontSize)
    assert.ok(slots.at(-1).y > geometry.fontSize)
    const next = wheelSlots(1, geometry, BACKSPACE_INDEX, LAST_INDEX)
    for (const slot of next.filter((item) => !slots.some((old) => old.index === item.index))) {
      assert.ok(slot.y > geometry.fontSize)
    }
    assert.ok(wheelSlots(BACKSPACE_INDEX, geometry, BACKSPACE_INDEX, LAST_INDEX)
      .every((slot) => slot.index >= BACKSPACE_INDEX))
  }
})
