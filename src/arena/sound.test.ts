import { afterEach, expect, test, vi } from 'vitest'
import { arenaSound, footstepCadence, spellSounds } from './sound'

afterEach(() => vi.unstubAllGlobals())

test('Mind Blast prepares, then plays release, flight and impact only after completion', () => {
  const play = vi.fn(), stop = vi.fn()
  const sound = spellSounds(play, stop)
  sound.accepted(2, 1500)
  expect(play.mock.calls).toEqual([['blast-prepare', { hold: true, limit: 1.5 }]])
  sound.canceled()
  expect(stop).toHaveBeenCalledOnce()
  expect(play).toHaveBeenCalledOnce()
  sound.accepted(2, 1500)
  sound.completed(2)
  expect(play.mock.calls.slice(2)).toEqual([
    ['blast-release'], ['blast-flight', { limit: .11 }], ['blast-hit', { after: .11 }],
  ])
})

test('instants cue once on acceptance and Mind Flay stops with its channel', () => {
  const play = vi.fn(), stop = vi.fn()
  const sound = spellSounds(play, stop)
  for (const slot of [0, 1, 3, 4]) sound.accepted(slot, slot === 4 ? 3000 : 0)
  sound.completed(4)
  expect(play.mock.calls).toEqual([
    ['pain'], ['plague'], ['death'], ['flay', { hold: true, limit: 3 }],
  ])
  expect(stop).toHaveBeenCalledOnce()
})

test('footsteps track travel and do not accumulate in the air or at rest', () => {
  const due = footstepCadence()
  const walk = (yards: number, grounded = true) => due(yards * 2.65, grounded)
  for (let i = 0; i < 8; i++) expect(walk(.2)).toBe(i === 7)
  expect(walk(0)).toBe(false)
  expect(walk(1.5)).toBe(false)
  expect(walk(3, false)).toBe(false)
  expect(walk(.2)).toBe(false)
  expect(walk(1.4)).toBe(true)
  expect(walk(-3)).toBe(false)
  expect(walk(1)).toBe(false)
})

test.each(['end', 'interrupt'])('Mind Flay holds its playback position through pause and resume until %s', async finish => {
  const page = new EventTarget()
  vi.stubGlobal('window', page)
  vi.stubGlobal('document', new EventTarget())
  vi.stubGlobal('fetch', async () => new Response(new Uint8Array(1)))
  const node = { connect: vi.fn(() => ({ connect: vi.fn() })), start: vi.fn(), stop: vi.fn() }
  const createBufferSource = vi.fn(() => node)
  const resume = vi.fn()
  const suspend = vi.fn()
  vi.stubGlobal('AudioContext', class {
    state = 'running'
    currentTime = 7
    sampleRate = 1000
    destination = {}
    createGain() {
      return { gain: { value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() }, connect: vi.fn() }
    }
    createBuffer() { return { getChannelData: () => new Float32Array(140) } }
    async decodeAudioData() { return { duration: 4.95 } }
    createBufferSource = createBufferSource
    async resume() { this.state = 'running'; resume() }
    async suspend() { this.state = 'suspended'; suspend() }
    async close() {}
  })
  const audio = arenaSound({ 'flay.ogg': 'data:audio/ogg;base64,AA==' })
  page.dispatchEvent(new Event('pointerdown'))
  audio.accepted(4, 3000)
  await vi.waitFor(() => expect(node.start).toHaveBeenCalledOnce())
  expect(node.stop).toHaveBeenCalledExactlyOnceWith(10)
  audio.pause(true)
  expect(suspend).toHaveBeenCalledOnce()
  expect(node.stop).toHaveBeenCalledTimes(1)
  page.dispatchEvent(new Event('keydown'))
  expect(resume).not.toHaveBeenCalled()
  audio.pause(false)
  expect(resume).toHaveBeenCalledOnce()
  expect(createBufferSource).toHaveBeenCalledOnce()
  if (finish === 'end') audio.completed(4)
  else audio.canceled()
  expect(node.stop).toHaveBeenCalledTimes(2)
  audio.dispose()
})
