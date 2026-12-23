import { useCallback, useEffect, useRef, useState } from 'react'
import { Arena } from './Arena'
import { readPreferences, savePreferences, type Preferences } from '../arena/bindings'
import { renderer } from '../arena/view'
import { spawn } from '../arena/world'
import { avatarModels, type AvatarModel } from '../arena/mesh'
import { hasEngine, startEngine } from '../combat/wowsims'
import { practice, type Mode, type Practice } from '../classes/priest/session'
import { stationaryTrial, type TrialSeconds } from '../encounters/stationary'
import { shadowPriest } from '../classes/priest/shadow'
import { characterLevel } from '../classes/priest/ranks'
import { Icon } from './Icons'
import { MenuLinks, OptionsWindow, type Panel } from './Menu'
import { modeNames } from './Practice'
import priestArt from './priest.svg'

function CharacterPreview({ avatar }: { avatar: AvatarModel }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const node = canvas.current!
    const scene = renderer(node, avatar)
    if (!scene) { setFailed(true); return }
    const character = { ...spawn(), x: 0, z: 0, pitch: .09, zoom: 3.55, heading: Math.PI - .4 }
    function draw() {
      const { clientWidth: width, clientHeight: height } = node
      if (!width || !height) return
      const ratio = Math.min(devicePixelRatio, 1.5, Math.sqrt(2300000 / (width * height)))
      const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio)
      if (node.width !== pixelWidth) node.width = pixelWidth
      if (node.height !== pixelHeight) node.height = pixelHeight
      scene?.draw(character, width, height, undefined, true)
    }
    let frame = 0, last = 0, disposed = false
    function animate(now: number) {
      if (disposed) return
      if (!document.hidden && now-last>=33) { draw(); last=now }
      frame=requestAnimationFrame(animate)
    }
    const resize = new ResizeObserver(draw)
    resize.observe(node)
    void scene.ready?.then(loaded=>{ if (loaded && !disposed) animate(performance.now()) })
    return () => {
      disposed=true
      cancelAnimationFrame(frame)
      resize.disconnect()
      scene.dispose()
    }
  }, [avatar])
  return failed ? <img alt="" src={priestArt}/> : <canvas aria-hidden="true" ref={canvas}/>
}

const descriptions: Record<Mode, string> = {
  free: 'Practice five spells on the dummy. Base ranks only, without gear or buffs. No time limit.',
  rotation: 'The first cast starts the clock. Compare your own unbuffed base damage across runs.',
  drill: 'Target the dummy to start. Match four independent Auto Shadow priorities. No damage simulation.',
  continuous: 'Fixed WoWSims export. Requires the optional local engine. Starts on your first cast. Ungraded.',
}

export function App() {
  const avatar = avatarModels[shadowPriest.model]
  const [name, setName] = useState('Vesper')
  const [mode, setMode] = useState<Mode>('free')
  const [seconds, setSeconds] = useState<TrialSeconds>(60)
  const [panel, setPanel] = useState<Panel>()
  const [settings, setSettings] = useState(readPreferences)
  const change = useCallback((next: Preferences) => {
    setSettings(next)
    savePreferences(next)
  }, [])
  const [run, setRun] = useState<{ round: Practice, id: number }>()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [level, setLevel] = useState(String(characterLevel))
  const [shadow, setShadow] = useState('0')
  const customRanks = mode === 'free' || mode === 'rotation'
  const statInputsOK = !!shadow.trim() && Number.isFinite(Number(shadow)) && Number(shadow) >= 0
    && Number.isInteger(Number(level)) && Number(level) >= 1 && Number(level) <= characterLevel
  async function start() {
    if (!name.trim() || loading || (customRanks && !statInputsOK)) return
    setLoading(true)
    setError(false)
    try {
      const step = mode === 'continuous' ? await startEngine(seconds) : undefined
      const round = practice({ mode, seconds, stats: customRanks ? { level: Number(level), shadowPower: Number(shadow) } : undefined }, step)
      setRun(current => ({ round, id: (current?.id ?? 0) + 1 }))
    } catch {
      setRun(undefined)
      setError(true)
    } finally {
      setLoading(false)
    }
  }
  if (run) return <Arena key={run.id} name={name.trim()} mode={mode} round={run.round} avatar={avatar}
    settings={settings} change={change} retry={start} back={() => setRun(undefined)}/>
  return <main className="title-screen">
    <CharacterPreview avatar={avatar}/>
    <div className="title-shade"/>
    <div className="title-content">
      <div className="hero">
        <div className="logo">
          <div className="kicker">WoW Forever</div>
          <h1>Proving Grounds</h1>
          <div className="ornament"><Icon name="crest"/></div>
        </div>
        <div className="hero-name">
          <strong>{name.trim() || 'Unnamed'}</strong>
          <span>{shadowPriest.name} · {shadowPriest.role}</span>
        </div>
      </div>
      <div className="selection panel">
        <h2>Character Select</h2>
        <label>Character name
          <input value={name} maxLength={18} autoComplete="off" spellCheck={false}
            onChange={e => setName(e.target.value)} onKeyDown={e => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) void start()
            }}/>
        </label>
        <div className="identity">
          <label>Class<span><Icon name="priest"/><select disabled aria-label="Class"><option>Priest</option></select></span></label>
          <label>Specialization<span><Icon name="pain"/><select disabled aria-label="Specialization"><option>Shadow</option></select></span></label>
        </div>
        <small>Only Shadow Priest is available.</small>
        <div className="divider"/>
        <label>Training mode
          <select disabled={loading} value={mode} onChange={e => { setMode(e.target.value as Mode); setError(false) }}>
            {(Object.keys(modeNames) as Mode[]).map(m => {
              const unavailable = m === 'continuous' && !hasEngine()
              return <option key={m} value={m} disabled={unavailable}>
                {unavailable ? 'WoWSims preset · Engine missing' : modeNames[m]}
              </option>
            })}
          </select>
        </label>
        {mode !== 'free' && <div className="lengths" role="group" aria-label="Session duration">
          {stationaryTrial.durationsSeconds.map(s =>
            <button key={s} aria-pressed={seconds === s} disabled={loading} onClick={() => setSeconds(s)}>{s / 60} min</button>)}
        </div>}
        {customRanks && <details className="training-stats">
          <summary>Damage estimate inputs</summary>
          <div className="identity">
            <label>Level<input type="number" min="1" max={characterLevel} step="1" value={level} onChange={e => setLevel(e.target.value)}/></label>
            <label>Effective Shadow power<input type="number" min="0" step="any" value={shadow} onChange={e => setShadow(e.target.value)}/></label>
          </div>
          <p>Enter your combined Shadow spell power. Uses the five fixed ranks when learned and estimates their mean before hit, crit and resistance.</p>
          {!statInputsOK && <p role="alert">Enter a whole level from 1 to {characterLevel} and nonnegative Shadow power.</p>}
        </details>}
        {error ? <p role="alert">Local WoWSims engine unavailable. Select free practice, timed rotation or priority prompts.</p>
          : <p>{descriptions[mode]}</p>}
        <button className="primary" disabled={!name.trim() || loading || (customRanks && !statInputsOK)} onClick={start}>
          {loading ? 'Loading engine…' : 'Enter Arena'}
        </button>
        <MenuLinks open={setPanel}/>
      </div>
    </div>
    <footer><span>Starfall Court</span><a href="https://wowsims.com/forever/priest/dps/" target="_blank" rel="noreferrer">Spell data · WoWSims Forever ↗</a></footer>
    {panel && <OptionsWindow panel={panel} settings={settings} change={change} close={() => setPanel(undefined)}/>}
  </main>
}
