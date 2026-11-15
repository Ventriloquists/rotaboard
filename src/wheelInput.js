export const CHORD_WINDOW_MS = 90
export const HOLD_DELAY_MS = 220
const RAMP_SECONDS = 6
const INITIAL_SPEED = 8
const MAX_SPEED = 48

const bindings = {
  ShiftLeft: { direction: -1, pair: 'shift', counterpart: 'ShiftRight' },
  ShiftRight: { direction: 1, pair: 'shift', counterpart: 'ShiftLeft' },
  ArrowLeft: { direction: -1, pair: 'arrows', counterpart: 'ArrowRight' },
  ArrowRight: { direction: 1, pair: 'arrows', counterpart: 'ArrowLeft' },
}

// Integrating the speed curve makes the distance independent of frame rate.
export function holdDistance(elapsedMs) {
  const seconds = Math.max(0, elapsedMs - HOLD_DELAY_MS) / 1000
  const ramp = Math.min(seconds, RAMP_SECONDS)
  return INITIAL_SPEED * ramp
    + ((MAX_SPEED - INITIAL_SPEED) * ramp ** 3) / (3 * RAMP_SECONDS ** 2)
    + MAX_SPEED * Math.max(0, seconds - RAMP_SECONDS)
}

export function createWheelInput({
  onStep,
  onCommit,
  onReset,
  now = () => performance.now(),
  requestFrame = (callback) => requestAnimationFrame(callback),
  cancelFrame = (frame) => cancelAnimationFrame(frame),
}) {
  const pressed = new Map()
  const latchedPairs = new Set()
  let frame = null

  function clear() {
    if (frame !== null) cancelFrame(frame)
    frame = null
    pressed.clear()
    latchedPairs.clear()
  }

  function tick(timestamp) {
    frame = null
    const active = [...pressed.values()].filter((key) => !key.suppressed)
    const opposing = active.some((key) => key.direction === -1)
      && active.some((key) => key.direction === 1)

    for (const key of active) {
      if (opposing) {
        key.startedAt = timestamp
        key.steps = 1
        key.canUndoInitial = false
        continue
      }
      const elapsed = timestamp - key.startedAt
      const desiredSteps = elapsed < HOLD_DELAY_MS
        ? 1
        : 2 + Math.floor(holdDistance(elapsed))
      const steps = desiredSteps - key.steps
      if (steps > 0) {
        onStep(key.direction * steps)
        key.steps = desiredSteps
        key.canUndoInitial = false
      }
    }

    if (active.length) frame = requestFrame(tick)
  }

  function keyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      if (['KeyV', 'KeyX', 'KeyY', 'KeyZ', 'Backspace', 'Delete'].includes(event.code)) {
        event.preventDefault()
        event.stopPropagation()
      }
      return
    }

    if (event.key === 'Tab' || event.key === 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    if (event.repeat || pressed.has(event.code)) return

    if (event.code === 'Space') {
      clear()
      onReset()
      return
    }

    const binding = bindings[event.code]
    if (!binding) return
    const key = {
      ...binding,
      startedAt: now(),
      steps: 1,
      initialStep: 0,
      canUndoInitial: true,
      suppressed: false,
    }
    pressed.set(event.code, key)
    const counterpart = pressed.get(binding.counterpart)

    if (counterpart || latchedPairs.has(binding.pair)) {
      key.suppressed = true
      if (counterpart) counterpart.suppressed = true
      if (!latchedPairs.has(binding.pair)) {
        latchedPairs.add(binding.pair)
        if (counterpart?.canUndoInitial && now() - counterpart.startedAt <= CHORD_WINDOW_MS) {
          // Undo only the applied step: a clamped boundary press must not move away from its stop.
          if (counterpart.initialStep !== 0) onStep(-counterpart.initialStep)
        }
        onCommit()
      }
    } else {
      key.initialStep = onStep(binding.direction)
    }

    if (frame === null) frame = requestFrame(tick)
  }

  function keyUp(event) {
    const binding = bindings[event.code]
    if (!binding) return
    event.preventDefault()
    event.stopPropagation()
    pressed.delete(event.code)
    if (!pressed.has(binding.counterpart)) latchedPairs.delete(binding.pair)
    if (!pressed.size && frame !== null) {
      cancelFrame(frame)
      frame = null
    }
  }

  return { keyDown, keyUp, clear }
}
