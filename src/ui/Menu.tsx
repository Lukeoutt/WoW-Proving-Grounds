import { useEffect, useRef, useState, type ReactNode } from 'react'
import { boundKey, clearSecondary, defaultVolume, findBinding, keyLabel, setBindingSlot, slots, spellKey, standard, swapBindingSlots, swapSlots, type Binding, type BindingSlot, type Preferences } from '../arena/bindings'
import { spells } from '../classes/priest/trial'
import { hasEngine } from '../combat/wowsims'
import profile from '../../docs/references/candidate-summary.json'
import { Icon, spellIcons } from './Icons'

export type Panel = 'menu' | 'settings' | 'talents'
export type Options = { settings: Preferences, change: (value: Preferences) => void }

const names: Record<Exclude<Binding, typeof slots[number]>, string> = {
  forward: 'Forward', back: 'Backpedal', left: 'Turn left', right: 'Turn right',
  strafeLeft: 'Strafe left', strafeRight: 'Strafe right', jump: 'Jump', target: 'Select visible enemy',
  attack: 'Shoot (wand auto-attack)', reset: 'Reset position', bag: 'Backpack',
}

function labelFor(action: Binding, settings: Preferences) {
  if (action in names) return names[action as keyof typeof names]
  const position = slots.findIndex(key => key === action)
  return spells[settings.order[position]!]!
}

export function MenuLinks({ open }: { open: (panel: Panel) => void }) {
  return <div className="menu-links">
    <button onClick={() => open('talents')}><Icon name="book"/>Talents</button>
    <button onClick={() => open('settings')}><Icon name="settings"/>Settings</button>
  </div>
}

export function Window({ title, children, close, settings = false }: {
  title: string, children: ReactNode, close: () => void, settings?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => node.close()
  }, [])
  return <dialog className={settings ? 'panel settings-window' : 'panel'} ref={ref} aria-label={title} onCancel={event => {
    event.preventDefault()
    close()
  }}>
    <div className="window-title"><h2>{title}</h2>
      <button aria-label="Close" onClick={close}>×</button></div>
    {children}
  </dialog>
}

const groups = {
  Movement: ['forward', 'back', 'left', 'right', 'strafeLeft', 'strafeRight', 'jump'],
  Combat: ['target', 'attack'],
  'Action bar': slots,
  Arena: ['bag', 'reset'],
} satisfies Record<string, readonly Binding[]>

const categories = ['Controls', 'Gamepad', 'Interface', 'Action Bars', 'Combat', 'Chat',
  'Key Bindings', 'Nameplates', 'Graphics', 'Audio'] as const

export function Settings({ settings, change, close }: Options & { close?: () => void }) {
  const [category, setCategory] = useState<typeof categories[number]>('Controls')
  const [binding, setBinding] = useState<BindingSlot>()
  const [conflict, setConflict] = useState<BindingSlot>()
  const [first, setFirst] = useState<number>()
  const [error, setError] = useState('')

  function clearSelection() {
    setFirst(undefined)
    setBinding(undefined)
    setConflict(undefined)
    setError('')
  }

  useEffect(() => {
    if (!binding) return
    const selected = binding
    function listen(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
      e.preventDefault()
      e.stopPropagation()
      if (e.repeat) return
      if (e.code === 'Escape') {
        clearSelection()
        return
      }
      if ((e.code === 'Delete' || e.code === 'Backspace') && selected.column === 'secondary') {
        change(clearSecondary(settings, selected.action))
        clearSelection()
        return
      }
      const result = setBindingSlot(settings, selected, e.code)
      if (typeof result === 'string') {
        setConflict(findBinding(settings, e.code))
        setError(result)
      } else {
        change(result)
        clearSelection()
      }
    }
    window.addEventListener('keydown', listen, true)
    return () => window.removeEventListener('keydown', listen, true)
  }, [binding, change, settings])

  return <>
    <div className="settings-layout">
      <nav aria-label="Settings categories">
        {categories.map(item => <button key={item} aria-pressed={category === item}
          onClick={() => { clearSelection(); setCategory(item) }}>{item}</button>)}
      </nav>
      <div className="settings-scroll" key={category}>
        <h3>{category}</h3>
        <section hidden={category !== 'Key Bindings'} aria-label="Key bindings">
          <div className="binding-status">
            <p role="status">{error || (binding
              ? 'Press a key for ' + labelFor(binding.action, settings) + ' or Esc to cancel.'
              : 'Select a slot and press a key. Delete clears a selected second key.')}</p>
            {conflict && binding && boundKey(settings, binding) && <button className="conflict" onClick={() => {
              change(swapBindingSlots(settings, binding, conflict))
              clearSelection()
            }}>Swap with {labelFor(conflict.action, settings)}</button>}
          </div>
          <table className="binding-table">
            <thead><tr><th scope="col">Action</th><th scope="col">Key 1</th><th scope="col">Key 2</th></tr></thead>
            {Object.entries(groups).map(([group, actions]) => <tbody key={group}>
              <tr className="binding-group"><th colSpan={3} scope="rowgroup">{group}</th></tr>
              {actions.map((action: Binding) => <tr key={action}>
                <th scope="row">{labelFor(action, settings)}</th>
                {(['keys', 'secondary'] as const).map((column, i) => {
                  const slot = { action, column }
                  const code = boundKey(settings, slot)
                  const active = binding?.action === action && binding.column === column
                  return <td key={column}><button aria-pressed={active}
                    aria-label={labelFor(action, settings) + ' · Key ' + (i + 1) + ' · ' + (code ? keyLabel(code) : 'Unbound')}
                    onClick={() => { clearSelection(); if (!active) setBinding(slot) }}>
                    <kbd>{active ? '…' : code ? keyLabel(code) : '—'}</kbd>
                  </button></td>
                })}
              </tr>)}
            </tbody>)}
          </table>
        </section>
        <section hidden={category !== 'Controls'} aria-label="Camera controls">
          <label className="speed">Camera turn speed <output>{settings.speed.toFixed(1)}×</output>
            <input type="range" min=".2" max="2.5" step=".1" value={settings.speed}
              onChange={e => change({ ...settings, speed: Number(e.target.value) })}/>
          </label>
          <p>Hold left to look or right to steer and strafe. Hold both to run. Scroll to zoom.</p>
        </section>
        <section hidden={category !== 'Audio'} aria-label="Sound">
          <label className="speed">Sound effects <output>{Math.round((settings.volume ?? defaultVolume) * 100)}%</output>
            <input type="range" min="0" max="1" step=".05" value={settings.volume ?? defaultVolume}
              onChange={e => change({ ...settings, volume: Number(e.target.value) })}/>
          </label>
          <label><input type="checkbox" checked={settings.muted ?? false}
            onChange={e => change({ ...settings, muted: e.target.checked })}/> Mute sound effects</label>
        </section>
        <section hidden={category !== 'Action Bars'} aria-label="Spell order">
          <p role="status">{first === undefined ? 'Drag spells on the action bar or select two here to swap them. Keys stay in place.'
            : 'Move ' + spells[settings.order[first]!] + ' to another slot. Select it again to cancel.'}</p>
          <div className="arrange" role="group" aria-label="Rearrange spells">{settings.order.map((id, position) =>
            <button key={position} title={spells[id]} aria-pressed={first === position}
              aria-label={'Slot ' + (position + 1) + ' · ' + spells[id]} onClick={() => {
                clearSelection()
                if (first === undefined) setFirst(position)
                else if (first !== position) change(swapSlots(settings, first, position))
              }}>
              <Icon name={spellIcons[id]!}/><kbd>{spellKey(settings, id)}</kbd>
            </button>)}</div>
        </section>
        <section hidden={category !== 'Gamepad'} aria-label="Gamepad">
          <p>Gamepad support is unavailable. The practice arena uses keyboard and mouse.</p>
        </section>
        <section hidden={category !== 'Interface'} aria-label="Interface">
          <label><input type="checkbox" checked={settings.showMinimap ?? true}
            onChange={e=>change({...settings, showMinimap:e.target.checked})}/> Show minimap</label>
          <p>The player arrow stays centered. Use the map buttons to zoom or click the dummy marker to select it.</p>
        </section>
        <section hidden={category !== 'Combat'} aria-label="Combat">
          <label><input type="checkbox" checked={settings.showDamage ?? true}
            onChange={e=>change({...settings, showDamage:e.target.checked})}/> Floating combat text</label>
          <p>Shoot uses wand range. Right-click the dummy to use melee.</p>
        </section>
        <section hidden={category !== 'Chat'} aria-label="Chat">
          <p>Chat is unavailable in solo practice.</p>
        </section>
        <section hidden={category !== 'Nameplates'} aria-label="Nameplates">
          <label><input type="checkbox" checked={settings.showNameplate ?? true}
            onChange={e=>change({...settings, showNameplate:e.target.checked})}/> Show training dummy nameplate</label>
          <p>Targeting the model, targeting with Tab and the target unit frame remain available.</p>
        </section>
        <section hidden={category !== 'Graphics'} aria-label="Graphics">
          <label>Scene resolution
            <select value={settings.renderScale ?? 1} onChange={e=>change({...settings, renderScale:Number(e.target.value)})}>
              <option value={1}>100%</option><option value={.8}>80%</option><option value={.65}>65%</option>
            </select>
          </label>
          <p>Lower values reduce 3D rendering cost. The interface stays at full resolution.</p>
          <label><input type="checkbox" checked={settings.showFrameStats ?? false}
            onChange={e=>change({...settings, showFrameStats:e.target.checked})}/> Show frame pacing</label>
        </section>
      </div>
    </div>
    <div className="settings-footer">
      <button className="subtle" onClick={() => { change(standard); clearSelection() }}>Defaults</button>
      {close && <button className="primary" onClick={close}>Done</button>}
    </div>
  </>
}

function Talents() {
  return <>
    <div className="profile"><Icon name="priest"/><div><h3>Shadow Priest</h3>Human · DPS · Fixed preset</div></div>
    <p>WoWSims Forever candidate loadout. Free practice and timed rotations use the base spell ranks without gear, buffs or talent bonuses.</p>
    <p>{hasEngine() ? 'The WoWSims preset uses the original export, gear, buffs and talents.'
      : 'The optional WoWSims engine files are absent. You can practice all five spells without them.'}</p>
    <label>Talent build<select value="fixed" disabled><option value="fixed">Shadow · Fixed candidate</option></select></label>
    <code>{profile.talents}</code>
    <p>Talent editing is unavailable. Ranks and effects still need confirmation against a specific WoW Forever build.</p>
    <h3>Priority drill</h3>
    <ol><li>Pain missing — Shadow Word: Pain</li><li>Plague missing — Devouring Plague</li>
      <li>Mind Blast ready — Mind Blast</li><li>Otherwise — Shadow Word: Death</li></ol>
    <p>These four consecutive Auto Shadow rows assume earlier priorities are handled. Each prompt is independent. No performance grade.</p>
    <a href="https://wowsims.com/forever/priest/dps/" target="_blank" rel="noreferrer">WoWSims Forever · DPS Priest ↗</a>
  </>
}

export function OptionsWindow({ panel, close, settings, change }: Options & { panel: Panel, close: () => void }) {
  return <Window title={panel === 'settings' ? 'Settings' : 'Talents'} close={close} settings={panel === 'settings'}>
    {panel === 'settings' ? <Settings settings={settings} change={change} close={close}/> :
      <><Talents/><button className="primary" onClick={close}>Done</button></>}
  </Window>
}
