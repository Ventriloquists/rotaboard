import { useCallback, useRef, useState } from 'react'
import { LexicalComposer } from '@lexical/react/LexicalComposer'
import Composer from './Composer'
import RotaryWheel from './RotaryWheel'
import { INITIAL_INDEX, clampIndex } from './characterSequence'

const editorConfig = {
  namespace: 'Rotaboard',
  onError(error) {
    throw error
  },
  theme: { paragraph: 'transcript-paragraph' },
}

export default function App() {
  const [index, setIndex] = useState(INITIAL_INDEX)
  const [characterCount, setCharacterCount] = useState(0)
  const [resetId, setResetId] = useState(0)
  const indexRef = useRef(INITIAL_INDEX)
  const resettingRef = useRef(false)

  const rotate = useCallback((steps) => {
    if (resettingRef.current) return 0
    const previousIndex = indexRef.current
    indexRef.current = clampIndex(previousIndex + steps)
    setIndex(indexRef.current)
    return indexRef.current - previousIndex
  }, [])

  const reset = useCallback(() => {
    if (resettingRef.current) return
    resettingRef.current = true
    setResetId((value) => value + 1)
  }, [])

  const resetAtMidpoint = useCallback(() => {
    indexRef.current = INITIAL_INDEX
    setIndex(INITIAL_INDEX)
  }, [])

  const finishReset = useCallback(() => {
    resettingRef.current = false
  }, [])

  return (
    <LexicalComposer initialConfig={editorConfig}>
      <main className="app-shell">
        <header className="topbar">
          <div className="brand">
            <span className="brand-dial" aria-hidden="true"><span /></span>
            <div className="brand-copy">
              <span className="brand-name">Rotaboard</span>
              <span className="brand-attribution">A Ventriloquists project</span>
            </div>
          </div>
          <p className="topbar-note">A character, one turn at a time.</p>
        </header>

        <section className="composition" aria-labelledby="composition-title">
          <div className="composition-heading">
            <h1 id="composition-title">Your text</h1>
            <span className="character-count" aria-live="polite">
              {characterCount} {characterCount === 1 ? 'character' : 'characters'}
            </span>
          </div>
          <div className="transcript-frame">
            <Composer
              indexRef={indexRef}
              resettingRef={resettingRef}
              onRotate={rotate}
              onReset={reset}
              onCount={setCharacterCount}
            />
          </div>
        </section>

        <section className="control-guide" aria-label="Keyboard controls">
          <div className="direction-hint">
            <div className="keycap-pair"><kbd>LEFT SHIFT</kbd><span>or</span><kbd>←</kbd></div>
            <span className="direction-label">Turn left</span>
          </div>
          <p className="commit-hint">Both together to enter<span>Hold either side to spin</span></p>
          <div className="direction-hint direction-hint-right">
            <div className="keycap-pair"><kbd>RIGHT SHIFT</kbd><span>or</span><kbd>→</kbd></div>
            <span className="direction-label">Turn right</span>
          </div>
        </section>
        <p className="reset-hint"><kbd>SPACE</kbd> Return to A <span>· Text stays put</span></p>

        <RotaryWheel
          index={index}
          resetId={resetId}
          onResetMidpoint={resetAtMidpoint}
          onResetEnd={finishReset}
        />
      </main>
    </LexicalComposer>
  )
}
