import { useEffect, useId, useRef, useState } from 'react'
import { BACKSPACE_INDEX, LAST_INDEX, entryAt } from './characterSequence'
import { wheelGeometry, wheelSlots } from './wheelGeometry'

function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return reduced
}

function useWheelMotion(index, resetId, onResetMidpoint, onResetEnd) {
  const reducedMotion = useReducedMotion()
  const position = useRef(index)
  const reset = useRef(null)
  const lastReset = useRef(resetId)
  const [motion, setMotion] = useState({ position: index, drop: 0, resetting: false })

  useEffect(() => {
    let frame
    let previousTime = performance.now()
    let target = index

    if (resetId !== lastReset.current) {
      lastReset.current = resetId
      reset.current = { startedAt: previousTime, midpoint: false }
    }

    function animate(time) {
      const delta = Math.max(0, time - previousTime)
      previousTime = time
      let drop = 0

      if (reset.current) {
        const elapsed = time - reset.current.startedAt
        if (reducedMotion || elapsed >= 280) {
          if (!reset.current.midpoint) {
            reset.current.midpoint = true
            position.current = 0
            target = 0
            onResetMidpoint()
          }
        }
        drop = elapsed < 280
          ? (elapsed / 280) ** 2
          : (1 - Math.min(1, (elapsed - 280) / 440)) ** 3

        if (reducedMotion || elapsed >= 720) {
          reset.current = null
          drop = 0
          onResetEnd()
        }
      } else {
        position.current = reducedMotion
          ? target
          : position.current + (target - position.current) * (1 - Math.exp(-delta / 55))
        if (Math.abs(target - position.current) < 0.001) position.current = target
      }

      setMotion({ position: position.current, drop, resetting: reset.current !== null })
      if (reset.current || position.current !== target) frame = requestAnimationFrame(animate)
    }

    frame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frame)
  }, [index, resetId, reducedMotion, onResetMidpoint, onResetEnd])

  return motion
}

export default function RotaryWheel({ index, resetId, onResetMidpoint, onResetEnd }) {
  const wordmarkPath = useId()
  const stage = useRef(null)
  const [size, setSize] = useState({ width: 800, height: 360 })
  const motion = useWheelMotion(index, resetId, onResetMidpoint, onResetEnd)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width, height })
    })
    observer.observe(stage.current)
    return () => observer.disconnect()
  }, [])

  const geometry = wheelGeometry(size.width, size.height)
  const slots = wheelSlots(motion.position, geometry, BACKSPACE_INDEX, LAST_INDEX)
  const selected = entryAt(index)
  const visibleCount = slots.filter(({ y }) => y < -geometry.fontSize / 2).length

  return (
    <section
      ref={stage}
      className="wheel-display"
      aria-label="Character wheel"
      data-index={index}
      data-position={motion.position.toFixed(3)}
      data-visible-count={visibleCount}
      data-state={motion.resetting ? 'resetting' : 'ready'}
      style={{
        '--dial-radius': `${geometry.radius}px`,
        '--glyph-size': `${geometry.fontSize}px`,
      }}
    >
      <div
        className="wheel-mechanism"
        style={{ transform: `translateY(${motion.drop * (geometry.radius + 80)}px)` }}
      >
        <div className="dial" aria-hidden="true">
          <div className="dial-ring dial-ring-outer" />
          <div className="dial-ring dial-ring-inner" />
          <svg className="dial-wordmark" viewBox="0 0 1000 1000" aria-hidden="true" focusable="false">
            <defs>
              <path id={wordmarkPath} d="M 180 500 A 320 320 0 0 1 820 500" />
            </defs>
            <text>
              <textPath href={`#${wordmarkPath}`} startOffset="50%" textAnchor="middle">
                VENTRILOQUISTS
              </textPath>
            </text>
          </svg>
        </div>
        <div className="dial-ticks" aria-hidden="true">
          {slots.map(({ index: characterIndex, angle, tickX, tickY }) => (
            <span
              className="ratchet-tick"
              key={characterIndex}
              data-character-index={characterIndex}
              style={{
                transform: `translate(-50%, -50%) translate(${tickX}px, ${tickY}px) rotate(${angle}rad)`,
              }}
            />
          ))}
        </div>
        <div className="wheel-characters" aria-hidden="true">
          {slots.map(({ index: characterIndex, angle, x, y }) => (
            <span
              className={`wheel-character${characterIndex === index ? ' is-selected' : ''}`}
              key={characterIndex}
              data-character-index={characterIndex}
              style={{
                transform: `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${angle}rad)`,
              }}
            >
              {entryAt(characterIndex).glyph}
            </span>
          ))}
        </div>
        <div
          className="selection-marker"
          aria-hidden="true"
          style={{
            width: geometry.pinWidth,
            height: geometry.pinLength,
            transform: `translate(-50%, -50%) translateY(${geometry.centerOffset - geometry.tickRadius}px)`,
          }}
        />
        <div className="selected-readout" role="status" aria-live="polite" aria-atomic="true">
          <span className="readout-character" aria-hidden="true">{selected.glyph}</span>
          <span className="readout-code" aria-hidden="true">{selected.code}</span>
          <span className="sr-only">Selected {selected.label}, {selected.code}</span>
        </div>
      </div>
    </section>
  )
}
