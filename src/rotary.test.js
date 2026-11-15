import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BACKSPACE_INDEX, LAST_INDEX, SPACE_INDEX, applyEntry, clampIndex, entryAt,
} from './characterSequence.js'
import { createWheelInput, holdDistance } from './wheelInput.js'
import { wheelGeometry, wheelSlots } from './wheelGeometry.js'

function keyboard() {
  let time = 0
  let nextFrame = 0
  const callbacks = new Map()
  const steps = []
  let commits = 0
  let resets = 0
  const controller = createWheelInput({
    now: () => time,
    requestFrame: (callback) => {
      callbacks.set(++nextFrame, callback)
      return nextFrame
    },
    cancelFrame: (id) => callbacks.delete(id),
    onStep: (delta) => steps.push(delta),
    onCommit: () => { commits += 1 },
    onReset: () => { resets += 1 },
  })
  return {
    controller,
    steps,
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

test('Unicode continues after Z and skips surrogate code points', () => {
  assert.equal(entryAt(25).text, 'Z')
  assert.equal(entryAt(26).text, 'Ā')
  assert.equal(entryAt(26 + 0xd800 - 0x100).text.codePointAt(0), 0xe000)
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

test('short taps rotate once and OS repeats do not add moves', () => {
  const keys = keyboard()
  keys.down('ArrowRight')
  keys.down('ArrowRight', true)
  keys.at(30)
  keys.up('ArrowRight')
  keys.at(1000)
  assert.deepEqual(keys.steps, [1])
})

test('a chord within the grace period commits once, without rotation on release', () => {
  for (const [left, right] of [['ShiftLeft', 'ShiftRight'], ['ArrowLeft', 'ArrowRight']]) {
    const keys = keyboard()
    keys.down(left)
    keys.at(50)
    keys.down(right)
    keys.down(right, true)
    keys.at(2000)
    keys.up(left)
    keys.down(left)
    keys.up(left)
    keys.up(right)
    assert.equal(keys.commits, 1)
    assert.deepEqual(keys.steps, [])
    keys.down(left)
    keys.down(right)
    assert.equal(keys.commits, 2)
  }
})

test('hold starts spinning at 500ms, accelerates and stops on release or blur', () => {
  const keys = keyboard()
  keys.down('ShiftRight')
  keys.at(90)
  assert.deepEqual(keys.steps, [1])
  keys.at(499)
  assert.deepEqual(keys.steps, [1])
  keys.at(500)
  assert.deepEqual(keys.steps, [1, 1])
  keys.at(1500)
  const firstSecond = keys.steps.reduce((sum, step) => sum + step, 0)
  keys.at(2500)
  const secondSecond = keys.steps.reduce((sum, step) => sum + step, 0) - firstSecond
  assert.ok(secondSecond > firstSecond - 2)
  keys.up('ShiftRight')
  const stopped = [...keys.steps]
  keys.at(5000)
  assert.deepEqual(keys.steps, stopped)
  keys.down('ArrowLeft')
  keys.controller.clear()
  keys.up('ArrowLeft')
  keys.at(10000)
  assert.deepEqual(keys.steps, stopped)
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
  assert.deepEqual(keys.steps, [])
  assert.equal(keys.commits, 0)
  keys.at(5500)
  assert.deepEqual(keys.steps, [1])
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
