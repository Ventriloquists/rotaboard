import { useCallback, useEffect, useRef, useState } from 'react'
import { LexicalComposer } from '@lexical/react/LexicalComposer'
import Composer from './Composer'
import RotaryWheel from './RotaryWheel'
import { INITIAL_INDEX, clampIndex } from './characterSequence'
import { createWheelAudio } from './wheelAudio'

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
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [soundIssue, setSoundIssue] = useState('')
  const indexRef = useRef(INITIAL_INDEX)
  const resettingRef = useRef(false)
  const audioRef = useRef(null)

  useEffect(() => {
    const audio = createWheelAudio({
      onError(error) {
        console.warn('Rotaboard sound unavailable:', error)
        setSoundEnabled(false)
        setSoundIssue('Mechanical sounds could not start. Press the sound button to try again.')
      },
    })
    audioRef.current = audio
    return () => {
      audioRef.current = null
      audio.dispose()
    }
  }, [])

  const activateSound = useCallback(() => audioRef.current?.activate(), [])
  const playSound = useCallback((action) => audioRef.current?.play(action), [])

  const toggleSound = () => {
    const enabled = !soundEnabled
    setSoundEnabled(enabled)
    setSoundIssue('')
    audioRef.current?.setEnabled(enabled)
    if (enabled) activateSound()
  }

  const rotate = useCallback((steps) => {
    if (resettingRef.current) return 0
    const previousIndex = indexRef.current
    indexRef.current = clampIndex(previousIndex + steps)
    const applied = indexRef.current - previousIndex
    if (applied !== 0) playSound('step')
    setIndex(indexRef.current)
    return applied
  }, [playSound])

  const reset = useCallback(() => {
    if (resettingRef.current) return
    resettingRef.current = true
    setResetId((value) => value + 1)
    playSound('reset')
  }, [playSound])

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
          <div className="topbar-tools">
            <p className="topbar-note">A character, one turn at a time.</p>
            <button
              type="button"
              className="sound-toggle"
              aria-label="Mechanical sounds"
              aria-pressed={soundEnabled}
              title={soundIssue || 'Toggle mechanical sounds'}
              onClick={toggleSound}
            >
              {soundIssue ? 'Sound unavailable' : soundEnabled ? 'Sound on' : 'Sound off'}
            </button>
            <span className="sr-only" role="status">{soundIssue}</span>
          </div>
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
              onGesture={activateSound}
              onAction={playSound}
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
