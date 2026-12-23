import { useState } from 'react'
import { keyLabel } from '../arena/bindings'
import { mapZoomLevels, reach, shootRange } from '../arena/world'
import { avatarModels, type AvatarModel } from '../arena/mesh'
import { firstPriest, type Outfit } from '../arena/gearAppearance'
import { whitemaneAsset } from '../arena/exportedAvatar'
import type { Mode, Practice } from '../classes/priest/session'
import { spells } from '../classes/priest/trial'
import { CastBar, Effects, Hotbar } from './Casting'
import { Icon } from './Icons'
import { DummyPortrait } from './DummyPortrait'
import { MenuLinks, OptionsWindow, Window, type Options } from './Menu'
import { Backpack, DamageBreakdown, PromptBar, RankGuide, Results, SessionInfo } from './Practice'
import { useArena } from './useArena'
import { Wardrobe } from './Wardrobe'
import './arena.css'

function Resource({ kind, value, max }: { kind: 'Health' | 'Mana', value?: number, max?: number }) {
  const known = value !== undefined && !!max
  return <div className={'resource ' + kind} title={known ? kind : kind + ' placeholder'}>
    <i style={{ width: known ? 100 * value / max + '%' : '100%' }}/>
    <span>{known ? Math.floor(value) + ' / ' + Math.floor(max) : kind + ' —'}</span>
  </div>
}

type Props = Options & { name: string, mode: Mode, round: Practice, back: () => void, retry: () => void, avatar?: AvatarModel }
export function Arena({ name, mode, round, back, retry, settings, change, avatar }: Props) {
  const { canvas, label, feedback, controller, hud, failed, panel, setPanel, view, impacts, notice, use } =
    useArena(round, mode, settings, avatar)
  const keys = settings.keys
  const [outfit,setOutfit]=useState<Outfit|undefined>(whitemaneAsset && avatar?.asset===whitemaneAsset ? undefined : firstPriest)
  const [appearanceStatus,setAppearanceStatus]=useState('')
  async function applyOutfit(next: Outfit) {
    if (!await controller.current?.setAvatar?.({ ...(avatar??avatarModels.priest),asset:next.asset })) return false
    setOutfit(next)
    return true
  }
  const level = view.local?.stats.level ?? view.state?.Level
  const [mapLevel, setMapLevel] = useState(1)
  function zoomMap(delta: number) {
    const level = Math.max(0, Math.min(mapZoomLevels.length - 1, mapLevel + delta))
    controller.current?.mapZoom(mapZoomLevels[level]!)
    setMapLevel(level)
  }
  const distance = hud && (Math.ceil(hud.yards * 10) / 10).toFixed(1) + ' yd'
  const choose = () => controller.current?.choose()
  const target = () => controller.current?.target()
  const close = () => setPanel(undefined)
  const toggle = () => controller.current?.toggle()
  const hint = mode === 'drill' && !view.elapsed ? 'Target the dummy to start' : 'Target the training dummy'
  const attackInRange = hud?.wand ? hud.inShootRange : hud?.close
  const status = hud?.armed
    ? (hud.wand ? 'Shoot' : 'Melee') + (attackInRange ? ' active' : ' · Out of range')
    : 'Shoot off'
  return <main className="viewport" data-hide-map={settings.showMinimap===false}
    data-hide-nameplate={settings.showNameplate===false} data-hide-damage={settings.showDamage===false}>
    <canvas aria-label="Training arena" tabIndex={0} ref={canvas}/>
    <output className="frame-stats" aria-label="Frame pacing" hidden>Measuring frames…</output>
    <div className="vignette"/>
    <button ref={label} hidden={!hud?.visible} className="nameplate" aria-pressed={!!hud?.selected}
      onClick={e => { if (!e.detail) choose() }}>
      Training Dummy <small>{distance}</small>
      <i/>
      <span className="impact-list" aria-hidden="true">
        {impacts.map(hit => <span className="damage"
          key={hit.at + '-' + hit.slot} title={spells[hit.slot]}>{Math.round(hit.amount)}</span>)}
      </span>
    </button>
    <div ref={feedback} hidden className="auto-hit">Hit</div>
    {failed ? <Window title="Graphics unavailable" close={back}>
      <p>WebGL 2 is required to render the training arena.</p><button onClick={back}>Character select</button>
    </Window> : <>
      <div className="frames">
        <div className="unit">
          <div className="portrait" role="img" aria-label="Priest class">
            <div className="portrait-mask"><Icon name="priest-frame"/></div>
          </div>
          {level !== undefined && <span className="level" title={'Level ' + level}>{level}</span>}
          <strong title={name}>{name}</strong>
          <Resource kind="Health" value={view.state?.Health} max={view.state?.MaxHealth}/>
          <Resource kind="Mana" value={view.state?.Mana} max={view.state?.MaxMana}/>
        </div>
        {hud?.selected && <div className="unit enemy">
          <div className="portrait"><DummyPortrait/></div>
          <span className="level" aria-hidden="true"><Icon name="target"/></span>
          <strong>Training Dummy</strong>
          <Resource kind="Health"/>
          <small>{distance} · {hud.inShootRange ? 'Shoot in range' : 'Outside Shoot'}</small>
          <Effects view={view}/>
        </div>}
      </div>
      <aside className="compass">
        <div className="map" aria-label="Arena map" title="North up · Arrow faces forward · Cone follows the camera">
          <div className="map-window">
            <i className="map-floor"/><i className="map-eye"/>
            <button title="Target the dummy" aria-label="Target dummy on map" onClick={choose}/>
            <svg className="map-player" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 1 21 21 12 17 3 21Z" fill="#fff2a5" stroke="#2a1514" strokeWidth="2" strokeLinejoin="round"/>
              <path d="M12 4 18.5 18.7 12 15Z" fill="#e49328"/>
            </svg>
          </div>
          <b>N</b>
        </div>
        <div>Starfall Court</div>
        <div className="map-zoom" role="group" aria-label="Minimap zoom">
          <button aria-label="Zoom minimap in" disabled={mapLevel === mapZoomLevels.length - 1}
            onClick={() => zoomMap(1)}>+</button>
          <button aria-label="Zoom minimap out" disabled={mapLevel === 0}
            onClick={() => zoomMap(-1)}>−</button>
        </div>
      </aside>
      <PromptBar view={view} settings={settings} selected={!!hud?.selected}/>
      <SessionInfo view={view} mode={mode} hits={hud?.hits ?? 0}/>
      <div className="utilities">
        <button title={'Reset position and auto-attacks (' + keyLabel(keys.reset) + ')'} aria-label="Reset position" onClick={() => controller.current?.reset()}>
          <Icon name="reset"/><kbd>{keyLabel(keys.reset)}</kbd>
        </button>
        <button aria-label="Game menu" title="Game menu" onClick={() => setPanel('menu')}><Icon name="menu"/></button>
        <button aria-label="Settings" title="Settings" onClick={() => setPanel('settings')}><Icon name="settings"/></button>
      </div>
      <div className="combat">
        {notice?.message &&
          <div className="notice" role="status" data-good={notice.good} key={notice.id}>{notice.message}</div>}
        <CastBar view={view}/>
        <div className="hint">
          {!hud?.selected && hud && !hud.visible ? <span>Look toward the red diamond to target</span> :
            !hud?.selected ? <button onClick={target}><kbd>{keyLabel(keys.target)}</kbd> {hint}</button> :
            !hud.visible ? <span>Target out of view · Drag to look around</span> :
            <span data-armed={hud?.armed} data-close={attackInRange}>{status} · {hud?.armed && !hud.wand ? reach : shootRange} yd</span>}
        </div>
        <Hotbar settings={settings} change={change} hud={hud} view={view} target={target} attack={toggle} use={use}
          focus={() => canvas.current?.focus()} flash={notice}
          bag={() => setPanel('bag')}/>
      </div>
    </>}
    {panel === 'menu' && <Window title="Game menu" close={close}>
      <p>{name} · Shadow Priest · Practice paused</p>
      <button className="primary" onClick={close}>Resume</button>
      <MenuLinks open={setPanel}/>
      {(view.local || view.state?.Damage !== undefined) &&
        <details><summary>Damage breakdown</summary><DamageBreakdown view={view}/></details>}
      {view.local && <RankGuide/>}
      <button className="subtle" onClick={back}>End practice &amp; return to title</button>
    </Window>}
    {panel === 'bag' && <Backpack settings={settings} close={close}
      appearance={outfit ? <Wardrobe outfit={outfit} apply={applyOutfit}/> : <details>
        <summary>Character appearance</summary>
        <p>The Whitemane outfit is a composed appearance. Equip changes are available on the Truefaith body.</p>
        {firstPriest.asset && <button className="subtle" onClick={()=>void applyOutfit(firstPriest).then(ok=>{
          if (!ok) setAppearanceStatus('The Truefaith model could not load.')
        })}>Use Truefaith appearance</button>}
        {appearanceStatus && <p role="status">{appearanceStatus}</p>}
      </details>}/>}
    {(panel === 'settings' || panel === 'talents') &&
      <OptionsWindow panel={panel} close={panel === 'settings' ? close : () => setPanel('menu')} settings={settings} change={change}/>}
    {panel === 'results' && <Results view={view} round={round} back={back} retry={retry}/>}
    {panel === 'error' && <Window title="Simulation stopped" close={back}>
      <p>The local WoWSims bridge stopped. This run cannot be evaluated.</p>
      <button onClick={back}>Character select</button>
    </Window>}
  </main>
}
