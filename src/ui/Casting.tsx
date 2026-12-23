import { useEffect, useState } from 'react'
import { keyLabel, slots, spellKey } from '../arena/bindings'
import type { PracticeView } from '../classes/priest/session'
import { actions } from '../classes/priest/priority'
import { spells } from '../classes/priest/trial'
import { meanRankDamage, ranks } from '../classes/priest/ranks'
import type { Hud } from '../arena/game'
import { shootRange } from '../arena/world'
import { Icon, spellIcons } from './Icons'
import type { Options } from './Menu'
import { spellDrag, type Drag } from './spellDrag'

const seconds = (ms: number) => (Math.ceil(ms / 100) / 10).toFixed(1)
export function CastBar({ view }: { view: PracticeView }) {
  if (!view.cast) return null
  const { slot, duration, ends } = view.cast
  const left = Math.max(0, Math.min(duration, ends - view.elapsed))
  const rank = ranks[slot]!
  const progress = duration ? (rank.channel ? left / duration : 1 - left / duration) : 0
  // Only the rank exercise supplies a known channel tick schedule.
  const periods = view.local && rank.channel ? Math.floor(duration / rank.period) : 0
  return <div className="cast-bar" role="progressbar" aria-label={spells[slot]} data-channel={rank.channel}
    aria-valuenow={Math.round(progress * 100)} aria-valuetext={seconds(left) + ' seconds left'}>
    <Icon name={spellIcons[slot]!}/>
    <div className="cast-track">
      <i className="cast-fill" style={{ width: progress * 100 + '%' }}/>
      {Array.from({ length: Math.max(0, periods - 1) }, (_, index) =>
        <i className="cast-tick" key={index} style={{ left: (index + 1) * 100 / periods + '%' }}/>)}
      <strong>{spells[slot]}</strong><time>{seconds(left)}s</time>
    </div>
  </div>
}

function sweep(value: number) {
  return { background: 'conic-gradient(#080710c9 ' + 100 * Math.min(1, Math.max(0, value)) + '%, transparent 0)' }
}

export function Effects({ view }: { view: PracticeView }) {
  return <div className="auras" role="group" aria-label="Target effects">{spells.map((name, id) => {
    const active = view.local?.timers[id]?.active ?? view.state?.Buttons[id]?.Active ?? 0
    const rank = ranks[id]!
    if (!active || rank.channel) return null
    const label = name + ' · ' + Math.ceil(active / 1000) + 's remaining'
    return <div key={name} title={label} aria-label={label}>
      <Icon name={spellIcons[id]!}/>
      {view.local && rank.duration > 0 && <i style={sweep(1 - active / rank.duration)}/>}
      <b>{Math.ceil(active / 1000)}</b>
    </div>
  })}</div>
}

function Tooltip({ id, view }: { id: number, view: PracticeView }) {
  const rank = ranks[id]!
  const insufficient = view.local && view.local.stats.level < rank.level
  const amount = view.local && Number(meanRankDamage(rank, view.local.stats).toFixed(1))
  return <span className="tooltip">
    <strong>{spells[id]}{view.local && <small>Rank {rank.rank}</small>}</strong>
    {view.local ? <>
      <span className="spell-stats">
        {rank.channel ? 'Channel · ' + seconds(rank.duration) + 's' : rank.cast ? seconds(rank.cast) + 's cast' : 'Instant'}
        <span className="range-label">{rank.yards} yd range</span>
      </span>
      {rank.cooldown > 0 && <span>{rank.cooldown / 1000}s cooldown</span>}
      <span className="spell-description">{insufficient ? 'Requires level ' + rank.level : <>
        {amount} {view.local.stats.shadowPower ? 'estimated damage' : 'base damage'}{rank.period > 0 &&
          ' every ' + (rank.period / 1000) + 's for ' + (rank.duration / 1000) + 's'}.
      </>}</span>
    </> : view.prompt ? 'Independent priority choice' : 'WoWSims preset'}
    <span className="move-hint">Drag onto a spell to swap</span>
  </span>
}

type BarProps = Options & { view: PracticeView, hud?: Hud, target: () => void,
  attack: () => void, use: (id: number) => void, bag: () => void, focus?: () => void,
  flash?: { id: number, spell?: number } }

export function Hotbar({ settings, change, view, hud, target, attack, use, bag, focus, flash }: BarProps) {
  const [drag, setDrag] = useState<Drag>()
  const [interaction] = useState(() => spellDrag(setDrag))
  useEffect(() => interaction.listen(), [interaction])
  const { keys, order } = settings
  return <div className="hotbar" role="group" aria-label="Action bar" data-dragging={drag !== undefined}>
    <button title="Select visible enemy" aria-label="Select visible enemy" onClick={target} className="acquire">
      <Icon name="target"/><kbd>{keyLabel(keys.target)}</kbd></button>
    <button title={'Toggle Shoot · ' + shootRange + ' yd'} aria-label="Auto-attack: Shoot"
      aria-pressed={!!hud?.armed && hud.wand} data-far={hud && !hud.inShootRange} onClick={attack}>
      <Icon name="attack"/><kbd>{keyLabel(keys.attack)}</kbd><i className="swing"/></button>
    <em/>
    {order.map((id, position) => {
      const name = spells[id]!
      const rank = ranks[id]!
      const engine = view.state?.Buttons[id]
      const cd = view.local?.timers[id]?.cooldown ?? engine?.Cooldown ?? 0
      const gcd = view.local?.gcd ?? view.state?.GCD ?? 0
      const left = Math.max(gcd, cd)
      const time = cd > gcd ? rank.cooldown : rank.gcd
      const far = !!view.local && !!hud && hud.yards > rank.yards
      const bound = spellKey(settings, id)
      const disabled = !!view.prompt && !actions[id]
      return <button key={slots[position]} aria-label={name + ' (' + bound + ')'} disabled={disabled}
        draggable={!disabled} data-moving={drag?.from === position} data-drop={drag?.over === position && drag.from !== position}
        data-far={far} data-casting={view.cast?.slot === id} data-unavailable={engine && !engine.Ready}
        onPointerDown={interaction.pointerDown}
        onDragStart={e => interaction.start(position, e.dataTransfer)}
        onDragOver={e => {
          if (disabled || !interaction.hover(position)) return
          e.preventDefault()
          e.dataTransfer.dropEffect = 'move'
        }}
        onDragLeave={() => interaction.hover()}
        onDrop={e => {
          if (disabled) return
          const next = interaction.drop(position, e.dataTransfer, settings)
          if (next === settings) return
          e.preventDefault()
          change(next)
        }}
        onDragEnd={() => { interaction.cancel(); focus?.() }}
        onClick={e => { if (interaction.canClick(e.detail)) use(id) }}>
        <Icon name={spellIcons[id]!}/>
        {view.local && left > 0 && <i className="recovery" style={sweep(left / Math.max(time, 1))}/>}
        {cd > 0 && <b>{cd > 1000 ? Math.ceil(cd / 1000) : seconds(cd)}</b>}
        {flash?.spell === id && <i key={flash.id} className="key-flash"/>}
        <kbd>{bound}</kbd>
        <Tooltip id={id} view={view}/>
      </button>
    })}
    <em/>
    <button title="Backpack" aria-label="Backpack" onClick={bag}><Icon name="bag"/><kbd>{keyLabel(keys.bag)}</kbd></button>
  </div>
}
