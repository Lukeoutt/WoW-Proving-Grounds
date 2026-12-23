import { footstepYards, stridePerYard } from './world'

const clips = import.meta.env.DEV
  ? import.meta.glob<string>('../../.local-audio/*.ogg', { eager: true, query: '?inline', import: 'default' })
  : {}

type Cue = 'pain' | 'plague' | 'blast-prepare' | 'blast-release' | 'blast-flight' | 'blast-hit' | 'flay' | 'death' | 'shoot'
type Timing = { hold?: boolean, after?: number, limit?: number }

export function spellSounds(play: (cue: Cue, timing?: Timing) => void, stopHeld: () => void) {
  return {
    accepted(slot: number, duration: number) {
      switch (slot) {
        case 0: play('pain'); break
        case 1: play('plague'); break
        case 2: if (duration > 0) play('blast-prepare', { hold: true, limit: duration / 1000 }); break
        case 3: play('death'); break
        case 4: if (duration > 0) play('flay', { hold: true, limit: duration / 1000 }); break
      }
    },
    completed(slot: number) {
      stopHeld()
      if (slot === 2) {
        play('blast-release')
        play('blast-flight', { limit: .11 })
        play('blast-hit', { after: .11 })
      }
    },
    canceled: stopHeld,
  }
}

function stoneSteps(context: AudioContext) {
  return [1.0, .91].map(tone => {
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * .14), context.sampleRate)
    const samples = buffer.getChannelData(0)
    let low = 0
    for (let i = 0; i < samples.length; i++) {
      const t = i / context.sampleRate
      low += .14 * (Math.random() * 2 - 1 - low)
      const heel = Math.sin(t * 2 * Math.PI * (106 - 260*t) * tone) * Math.exp(-46*t)
      const grit = low * Math.exp(-27*t) + low * .59 * Math.exp(-Math.abs(t-.04)*58)
      samples[i] = (heel*.46 + grit*.69) * Math.min(1, t*1300) * Math.min(1, (.14-t)*95)
    }
    return buffer
  })
}

export function arenaSound(sources = clips) {
  let context: AudioContext | undefined
  let gain: GainNode | undefined
  let volume = .6, muted = false, paused = false
  let generation = 0, heldGeneration = 0, foot = 0
  let steps: AudioBuffer[] = []
  const sounds = new Map<Cue, Promise<AudioBuffer | undefined>>()
  const active = new Map<AudioBufferSourceNode, boolean>()
  const events = new AbortController()

  function unlock() {
    if (typeof AudioContext === 'undefined') return
    try {
      if (!context) {
        context = new AudioContext()
        gain = context.createGain()
        gain.connect(context.destination)
        gain.gain.value = muted ? 0 : volume
        steps = stoneSteps(context)
        for (const path in sources) {
          const cue = path.split('/').pop()!.replace(/\.ogg$/, '') as Cue
          sounds.set(cue, fetch(sources[path]!).then(r => r.arrayBuffer())
            .then(bytes => context?.decodeAudioData(bytes)).catch(() => undefined))
        }
      }
      if (!paused && context.state !== 'running') void context.resume().catch(() => {})
    } catch {
      // Audio availability must never affect input or combat.
    }
  }
  const options = { signal: events.signal, capture: true }
  for (const event of ['keydown', 'pointerdown', 'click']) window.addEventListener(event, unlock, options)
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop('all') }, options)

  function start(buffer: AudioBuffer, { hold = false, after = 0, limit }: Timing = {}, level = 1) {
    if (!context || !gain || document.hidden || (!hold && (paused || muted || context.state !== 'running'))) return
    const source = context.createBufferSource()
    source.buffer = buffer
    const trim = context.createGain()
    trim.gain.value = level
    source.connect(trim).connect(gain)
    active.set(source, hold)
    source.onended = () => {
      source.disconnect()
      trim.disconnect()
      active.delete(source)
    }
    const at = context.currentTime + after
    source.start(at)
    if (limit !== undefined && limit < buffer.duration) {
      trim.gain.setValueAtTime(level, at + Math.max(0, limit - .023))
      trim.gain.linearRampToValueAtTime(0, at + limit)
      source.stop(at + limit)
    }
  }
  function stop(group: 'held' | 'transient' | 'all') {
    if (group !== 'transient') heldGeneration++
    if (group !== 'held') generation++
    for (const [source, held] of active) {
      if (group !== 'all' && held !== (group === 'held')) continue
      source.stop()
      active.delete(source)
    }
  }
  function play(cue: Cue, timing: Timing = {}) {
    const current = generation, held = heldGeneration
    const promise = sounds.get(cue)
    if (!promise || (!timing.hold && (paused || muted))) return
    void promise.then(buffer => {
      if (!buffer || (timing.hold ? held !== heldGeneration : current !== generation)) return
      start(buffer, timing, cue === 'blast-flight' ? .45 : 1)
    }).catch(() => {})
  }
  return {
    ...spellSounds(play, () => stop('held')),
    shoot: () => play('shoot'),
    step() {
      const buffer = steps[foot++ % 2]
      if (buffer) start(buffer, {}, .38)
    },
    configure(nextVolume: number, nextMuted: boolean) {
      volume = nextVolume
      muted = nextMuted
      if (gain) gain.gain.value = muted ? 0 : volume
      if (muted) stop('transient')
    },
    pause(value: boolean) {
      if (paused === value) return
      paused = value
      if (value) {
        // The suspended audio clock retains the buffer position and the
        // scheduled channel end while the arena clock is paused.
        stop('transient')
        if (context) void context.suspend().catch(() => {})
      } else if (context) void context.resume().catch(() => {})
    },
    dispose() {
      stop('all')
      events.abort()
      if (context) void context.close().catch(() => {})
    },
  }
}

// The world increments stride by 2.65 radians per simulated yard traveled.
export function footstepCadence() {
  let progress = 0
  return (strideDelta: number, grounded: boolean) => {
    if (!grounded || strideDelta <= 0) {
      progress = 0
      return false
    }
    progress += strideDelta
    const interval = footstepYards * stridePerYard
    if (progress < interval) return false
    progress %= interval
    return true
  }
}
