import { useEffect, useRef, useState } from 'react'
import { connect, type Hud } from '../arena/game'
import { defaultVolume, type Preferences } from '../arena/bindings'
import { arenaSound } from '../arena/sound'
import type { AvatarModel } from '../arena/mesh'
import type { Mode, Practice } from '../classes/priest/session'
import type { Panel } from './Menu'

type ArenaPanel = Panel | 'bag' | 'results' | 'error'
type Notice = { message: string, good: boolean, id: number, spell?: number }

// The arena owns input and the camera. This adapter timestamps explicit
// actions, forwards position and publishes small HUD snapshots at 20 Hz.
export function useArena(round: Practice, mode: Mode, settings: Preferences, avatar?: AvatarModel) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const label = useRef<HTMLButtonElement>(null)
  const feedback = useRef<HTMLDivElement>(null)
  const controller = useRef<ReturnType<typeof connect>>(null)
  const [failed, setFailed] = useState(false)
  const [hud, setHud] = useState<Hud>()
  const [view, setView] = useState(round.read)
  const [panel, setPanel] = useState<ArenaPanel>()
  const [notice, setNotice] = useState<Notice>()
  const [impacts, setImpacts] = useState(round.collect)
  const clock = useRef<{ start?: number, paused?: number }>({})
  const action = useRef<(slot: number) => void>(() => {})
  const sound = useRef<ReturnType<typeof arenaSound>>(null)

  useEffect(() => {
    const timer = clock.current
    const audio = arenaSound()
    sound.current = audio
    let ended = false, lastNotice = 0, lastImpact = 0
    let lastSecond = -1, animating = false
    function show(message: string, good = false, spell?: number) {
      lastNotice = performance.now()
      setNotice({ message, good, id: lastNotice, spell })
    }
    function interrupt() {
      if (!round.interrupt()) return false
      audio.canceled()
      game?.cancelEffect()
      show('Interrupted')
      setView(round.read())
      return true
    }
    function tick(slot?: number) {
      if (!game || timer.paused !== undefined || ended || document.hidden) return
      const now = performance.now()
      if (lastNotice && now - lastNotice > 1600) {
        lastNotice = 0
        setNotice(undefined)
      }
      if (lastImpact && now - lastImpact > 950) {
        lastImpact = 0
        setImpacts([])
      }
      if (slot !== undefined && !game.selected()) {
        show('Select the training dummy first')
        return
      }
      if (timer.start === undefined && slot === undefined) return
      const elapsed = timer.start === undefined ? 0 : now - timer.start
      try {
        const position = game.position()
        const cast = round.read().cast
        if (round.tick(elapsed, position)) {
          audio.canceled()
          game.cancelEffect()
          show('Interrupted')
        } else if (cast && !round.read().cast) {
          audio.completed(cast.slot)
        }
        if (slot !== undefined) {
          const response = round.use(elapsed, slot, position)
          const duration = response.accepted ? round.read().cast?.duration ?? 0 : 0
          if (response.accepted) {
            timer.start ??= now
            game.play(slot, duration)
            if (mode !== 'drill') audio.accepted(slot, duration)
          }
          // The cast bar names the spell. Keep its key flash without a
          // duplicate notice briefly popping back up on completion.
          show(duration ? '' : response.text, response.accepted && response.matched !== false, response.accepted ? slot : undefined)
        }
        const next = round.read()
        // The simulation clock stays independent of HUD updates. Once all
        // timers settle, an idle session only needs a new readout each second.
        const second = Math.floor(next.elapsed / 1000)
        const active = !!(next.state || next.cast || next.local?.gcd ||
          next.local?.timers.some(t => t.cooldown || t.active))
        if (slot !== undefined || next.done || active || animating || second !== lastSecond) {
          setView(next)
          lastSecond = second
        }
        animating = active
        const hits = round.collect().filter(h => next.elapsed - h.at < 950)
        if (hits.length) {
          lastImpact = now
          setImpacts(previous => [...previous.filter(h => next.elapsed - h.at < 850), ...hits].slice(-5))
        }
        if (next.done) {
          ended = true
          setPanel('results')
        }
      } catch (error) {
        console.error(error)
        ended = true
        setPanel('error')
      }
    }
    const game = connect(canvas.current!, label.current!, feedback.current!, state => {
      setHud(state)
      if (state.selected && mode === 'drill') timer.start ??= performance.now()
    }, {
      spell: tick, menu: () => setPanel('menu'), bag: () => setPanel('bag'), cancelCast: interrupt,
      noTarget: () => show('No enemy in view'),
      step: audio.step, hit: audio.shoot,
    }, avatar)
    controller.current = game
    if (!game) { setFailed(true); audio.dispose(); sound.current = null; return }
    action.current = tick
    const handle = window.setInterval(tick, 50)
    return () => {
      window.clearInterval(handle)
      game.dispose()
      audio.dispose()
      sound.current = null
      controller.current = null
    }
  }, [mode, round, avatar])

  useEffect(() => {
    controller.current?.configure(settings)
    sound.current?.configure(settings.volume ?? defaultVolume, settings.muted ?? false)
  }, [settings])

  useEffect(() => {
    const timer = clock.current
    if (panel) timer.paused ??= performance.now()
    else if (timer.paused !== undefined) {
      if (timer.start !== undefined) timer.start += performance.now() - timer.paused
      timer.paused = undefined
    }
    controller.current?.pause(!!panel)
    sound.current?.pause(!!panel)
  }, [panel])

  return { canvas, label, feedback, controller, hud, failed, panel, setPanel, notice,
    view, impacts, use: (slot: number) => { canvas.current?.focus(); action.current(slot) } }
}
