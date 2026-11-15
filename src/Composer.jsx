import { useCallback, useEffect } from 'react'
import { ContentEditable } from '@lexical/react/LexicalContentEditable'
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary'
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin'
import { PlainTextPlugin } from '@lexical/react/LexicalPlainTextPlugin'
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext'
import { $createParagraphNode, $createTextNode, $getRoot } from 'lexical'
import { applyEntry, countCharacters, entryAt } from './characterSequence'
import { createWheelInput } from './wheelInput'

export default function Composer({ indexRef, onRotate, onReset, onCount, onGesture, onAction, resettingRef }) {
  const [editor] = useLexicalComposerContext()

  const commit = useCallback(() => {
    if (resettingRef.current) return
    const entry = entryAt(indexRef.current)
    editor.update(() => {
      const root = $getRoot()
      const previousText = root.getTextContent()
      const nextText = applyEntry(previousText, entry)
      if (nextText === previousText) return
      root.clear()
      const paragraph = $createParagraphNode()
      if (nextText) paragraph.append($createTextNode(nextText))
      root.append(paragraph)
      onAction(entry.kind === 'backspace' ? 'backspace' : 'commit')
    })
  }, [editor, indexRef, onAction, resettingRef])

  useEffect(() => {
    const blockedEvents = ['beforeinput', 'cut', 'paste', 'drop']
    const preventInput = (event) => {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    let currentRoot
    const unregister = editor.registerRootListener((root, previousRoot) => {
      for (const eventType of blockedEvents) {
        previousRoot?.removeEventListener(eventType, preventInput, true)
        root?.addEventListener(eventType, preventInput, true)
      }
      currentRoot = root
    })
    return () => {
      unregister()
      for (const eventType of blockedEvents) {
        currentRoot?.removeEventListener(eventType, preventInput, true)
      }
    }
  }, [editor])

  useEffect(() => {
    const controls = createWheelInput({ onStep: onRotate, onCommit: commit, onReset, onGesture })
    const clearWhenHidden = () => {
      if (document.hidden) controls.clear()
    }
    window.addEventListener('keydown', controls.keyDown, true)
    window.addEventListener('keyup', controls.keyUp, true)
    window.addEventListener('blur', controls.clear)
    document.addEventListener('visibilitychange', clearWhenHidden)
    return () => {
      controls.clear()
      window.removeEventListener('keydown', controls.keyDown, true)
      window.removeEventListener('keyup', controls.keyUp, true)
      window.removeEventListener('blur', controls.clear)
      document.removeEventListener('visibilitychange', clearWhenHidden)
    }
  }, [commit, onGesture, onReset, onRotate])

  const handleChange = useCallback((state) => {
    state.read(() => onCount(countCharacters($getRoot().getTextContent())))
  }, [onCount])

  return (
    <>
      <PlainTextPlugin
        contentEditable={
          <ContentEditable
            aria-label="Composed text"
            aria-readonly="true"
            className="transcript-editor"
            spellCheck={false}
            inputMode="none"
          />
        }
        placeholder={
          <div className="transcript-placeholder">Characters you enter will appear here</div>
        }
        ErrorBoundary={LexicalErrorBoundary}
      />
      <OnChangePlugin onChange={handleChange} />
    </>
  )
}
