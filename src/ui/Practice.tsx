import { useEffect, useState, type ReactNode } from 'react'
import { findBinding, keyLabel, spellKey, type Preferences } from '../arena/bindings'
import { actions } from '../classes/priest/priority'
import { spells } from '../classes/priest/trial'
import { ranks } from '../classes/priest/ranks'
import type { Mode, Practice, PracticeView } from '../classes/priest/session'
import profile from '../../docs/references/candidate-summary.json'
import { Icon, spellIcons } from './Icons'
import { Window } from './Menu'

export const modeNames: Record<Mode, string> = {
  free: 'Free practice', rotation: 'Timed rotation', drill: 'Priority prompts', continuous: 'WoWSims preset · Beta',
}

export function clock(ms: number) {
  const seconds = Math.ceil(ms / 1000)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

export const dps = (view: PracticeView) => view.local && view.elapsed >= 1000
  ? (view.local.total * 1000 / view.elapsed).toFixed(1) : '—'

const presetDps = (view: PracticeView) => view.state?.Damage !== undefined && view.elapsed >= 1000
  ? (view.state.Damage * 1000 / view.elapsed).toFixed(1) : '—'

export function SessionInfo({ view, mode, hits }: { view: PracticeView, mode: Mode, hits: number }) {
  return <aside className="meter">
    <div className="meter-title">{modeNames[mode]} <time>{clock(view.left ?? Math.floor(view.elapsed / 1000) * 1000)}</time></div>
    {view.local && <div><span>{view.local.stats.shadowPower ? 'Estimated DPS' : 'Base DPS'}</span><b>{dps(view)}</b></div>}
    {view.state?.Damage !== undefined && <div><span>Selected spell DPS</span><b>{presetDps(view)}</b></div>}
    {view.prompt ? <div><span>Matched</span><b>{view.matchedCount} / {view.count}</b></div>
      : <div><span>Casts</span><b>{view.count}</b></div>}
    <div><span>Auto-attack hits</span><b>{hits}</b></div>
    <small>{view.local ? 'Mean before outcomes' : view.prompt ? 'Independent prompts' : 'Experimental · Ungraded'}</small>
  </aside>
}

export function DamageBreakdown({ view }: { view: PracticeView }) {
  const total = view.local?.total ?? view.state?.Damage
  const perSpell = view.local?.perSpell ?? view.state?.SpellDamage
  if (total === undefined || !perSpell) return null
  const stat = view.local?.stats
  return <>
    <h3>{stat ? dps(view) + (stat.shadowPower ? ' estimated DPS' : ' base DPS') : presetDps(view) + ' selected spell DPS'}</h3>
    <p>{total.toFixed(1)} {stat ? 'estimated damage' : 'resolved spell damage'} · {view.count} spells started</p>
    <ul className="results">{perSpell.map((amount, i) =>
      <li key={i}>
        <i style={{ width: (total ? 100 * amount / total : 0) + '%' }}/>
        <Icon name={spellIcons[i]!}/><span>{spells[i]}</span><strong>{amount.toFixed(1)}</strong>
      </li>)}</ul>
    {stat ? <p>Level {stat.level} · {stat.shadowPower} effective Shadow power. Mean before rolls and combat modifiers.</p>
      : <p>WoWSims preset results for the five tracked spell ranks. Player level {view.state?.Level ?? '—'} · Target level {view.state?.TargetLevel ?? '—'}.</p>}
    {view.state?.Stats && <p>Spell power {view.state.Stats.SpellPower} · Additional Shadow power {view.state.Stats.ShadowPower}
      {' · Intellect ' + view.state.Stats.Intellect + ' · Spirit ' + view.state.Stats.Spirit}</p>}
    <p>Expected DPS unavailable. No matched benchmark has been validated.</p>
  </>
}

export function PromptBar({ view, settings, selected }: { view: PracticeView, settings: Preferences, selected: boolean }) {
  const p = view.prompt
  if (!p) return null
  const choices = actions.map((_, id) => spellKey(settings, id))
  return <aside className="prompts" aria-live="polite">
    {selected ? <>
      <strong>Choice {view.count + 1} · Press {choices.join(' / ')}</strong>
      <div className="conditions" key={view.count}>
        <span data-on={p.painActive}><Icon name="pain"/>Pain {p.painActive ? 'active' : 'missing'}</span>
        <span data-on={p.plagueActive}><Icon name="plague"/>Plague {p.plagueActive ? 'active' : 'missing'}</span>
        <span data-on={p.blastReady}><Icon name="blast"/>Blast {p.blastReady ? 'ready' : 'unavailable'}</span>
      </div>
      <small>Refresh missing effects in order, then Blast if ready, otherwise Death.</small>
    </> : <strong>{keyLabel(settings.keys.target)} · {view.elapsed ? 'Retarget to answer' : 'Select the dummy to start the clock'}</strong>}
  </aside>
}

export function Results({ round, view, back, retry }: {
  round: Practice, view: PracticeView, back: () => void, retry: () => void,
}) {
  const stats = round.results()
  const { decisions, metrics } = stats
  return <Window title="Practice complete" close={back}>
    <p>{clock(view.elapsed)} · {view.count} {view.prompt ? 'choices' : 'casts'} · Ungraded</p>
    <DamageBreakdown view={view}/>
    {view.prompt && <>
      <h3>{decisions.matches} of {decisions.attempts} matched</h3>
      <p>Four Auto Shadow priority rows · {decisions.meanMs === null ? 'No responses' : decisions.meanMs + ' ms mean choice time'}</p>
    </>}
    {metrics && <>
      <p>{stats.accepted} accepted · {stats.rejected} rejected</p>
      <p>Cast or channel {metrics.castPercent}% · Including action lock {metrics.occupiedPercent}% · {(metrics.unlockedMs / 1000).toFixed(1)}s unlocked</p>
      <p>{stats.matches}/{stats.reviewed} matched the four priority rows. Only accepted inputs with an eligible row count. Unlocked time can be unavoidable.</p>
      <details><summary>Action history</summary><ol>{stats.attempts.map((a, i) =>
        <li key={i}>{(a.at / 1000).toFixed(1)}s · {spells[a.slot]} · {a.accepted ? 'Accepted' : 'Rejected'}
          {a.accepted && a.expected >= 0 && a.slot !== a.expected && ' · First eligible ' + spells[a.expected]}</li>)}</ol></details>
    </>}
    <button className="primary" onClick={retry}>Practice again</button>
    <button className="subtle" onClick={back}>Character select</button>
  </Window>
}

export function Backpack({ close, settings, appearance }: { close: () => void, settings: Preferences, appearance?: ReactNode }) {
  const [index, setIndex] = useState(0)
  const item = profile.equipmentInExportOrder[index]!
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (findBinding(settings, e.code)?.action === 'bag' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault()
        close()
      }
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [close, settings])
  return <Window title="Backpack" close={close}>
    <div className="profile"><Icon name="bag"/><div><h3>Shadow Priest</h3>Fixed WoWSims loadout · Read only</div></div>
    <div className="equipment">{profile.equipmentInExportOrder.map((entry, i) =>
      <button key={i} disabled={!entry.itemId} aria-pressed={index === i} onClick={() => setIndex(i)}>
        <small>Slot {i+1}</small>{entry.itemId ?? 'Empty'}</button>)}</div>
    <p>Item {item.itemId} · {item.enchantId ? 'Enchant ' + item.enchantId : 'No enchant listed'}</p>
    <p>Export order and IDs only. This gear applies to the WoWSims preset. Base practice excludes equipment bonuses.</p>
    {appearance}
    <button className="subtle" onClick={close}>Close <kbd>{keyLabel(settings.keys.bag)}</kbd></button>
  </Window>
}

export function RankGuide() {
  return <details>
    <summary>Spell ranks and damage model</summary>
    <ul>{ranks.map((r, i) => <li key={r.id}>{spells[i]} · Rank {r.rank} · {r.yards} yd</li>)}</ul>
    <p>Level 60 base effects from WoWSims Forever 262e1ca, matching 1.60.1.71427 data. No gear, talents, mana costs, mitigation, crits or buffs. This is an estimate, not a live-game benchmark.</p>
    <p>In base practice, move to interrupt casts and channels. Swing reach and timing are sandbox settings. Dummy health is illustrative.</p>
  </details>
}
