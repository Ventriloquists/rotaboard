const MAX_VOICES = 4
const TICK_INTERVAL = 0.04
const sounds = {
  step: [{ delay: 0, frequency: 2400, duration: 0.018, gain: 0.16 }],
  commit: [
    { delay: 0, frequency: 1500, duration: 0.03, gain: 0.24 },
    { delay: 0.025, frequency: 750, duration: 0.035, gain: 0.18 },
  ],
  backspace: [
    { delay: 0, frequency: 850, duration: 0.045, gain: 0.25 },
    { delay: 0.022, frequency: 450, duration: 0.04, gain: 0.18 },
  ],
  reset: [
    { delay: 0, frequency: 1100, duration: 0.035, gain: 0.16 },
    { delay: 0.065, frequency: 500, duration: 0.055, gain: 0.16 },
  ],
}

export function createWheelAudio({
  createContext = () => {
    if (!globalThis.AudioContext) throw new Error('This browser does not support Web Audio.')
    return new globalThis.AudioContext({ latencyHint: 'interactive' })
  },
  onError = (error) => console.warn('Rotaboard sound unavailable:', error),
} = {}) {
  const voices = new Set()
  let context
  let master
  let noise
  let enabled = true
  let disposed = false
  let resuming = false
  let lastTick = -Infinity

  function disconnect(voice) {
    voice.source.onended = null
    voice.source.disconnect()
    voice.filter.disconnect()
    voice.envelope.disconnect()
    voices.delete(voice)
  }

  function stop(voice) {
    voice.source.stop()
    disconnect(voice)
  }

  function setEnabled(value) {
    enabled = value
    lastTick = -Infinity
    if (!enabled) for (const voice of voices) stop(voice)
  }

  function reportError(error) {
    if (disposed) return
    setEnabled(false)
    onError(error)
  }

  function activate() {
    if (!enabled || disposed) return
    try {
      if (!context) {
        context = createContext()
        noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.1), context.sampleRate)
        const samples = noise.getChannelData(0)
        for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1
        master = context.createGain()
        master.gain.value = 0.35
        master.connect(context.destination)
      }
      if (context.state !== 'running' && !resuming) {
        resuming = true
        context.resume().then(() => {
          resuming = false
          if (!disposed && enabled && context.state !== 'running') {
            reportError(new Error('Audio is blocked. Enable sound to try again.'))
          }
        }, (error) => {
          resuming = false
          reportError(error)
        })
      }
    } catch (error) {
      reportError(error)
    }
  }

  function play(action) {
    if (!enabled || disposed || context?.state !== 'running') return
    const time = context.currentTime
    if (action === 'step') {
      if (time - lastTick < TICK_INTERVAL) return
      lastTick = time
    }
    try {
      for (const click of sounds[action]) {
        if (voices.size >= MAX_VOICES) stop(voices.values().next().value)
        const source = context.createBufferSource()
        const filter = context.createBiquadFilter()
        const envelope = context.createGain()
        const start = time + click.delay
        source.buffer = noise
        filter.type = 'bandpass'
        filter.frequency.value = click.frequency
        filter.Q.value = 0.7
        envelope.gain.setValueAtTime(0, start)
        envelope.gain.linearRampToValueAtTime(click.gain, start + 0.001)
        envelope.gain.exponentialRampToValueAtTime(0.0001, start + click.duration)
        source.connect(filter)
        filter.connect(envelope)
        envelope.connect(master)
        source.start(start)
        source.stop(start + click.duration)
        const voice = { source, filter, envelope }
        voices.add(voice)
        source.onended = () => disconnect(voice)
      }
    } catch (error) {
      reportError(error)
    }
  }

  function dispose() {
    disposed = true
    for (const voice of voices) stop(voice)
    master?.disconnect()
    if (context && context.state !== 'closed') {
      context.close().catch((error) => console.warn('Rotaboard audio cleanup failed:', error))
    }
  }

  return { activate, play, setEnabled, dispose }
}
