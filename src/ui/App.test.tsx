import { existsSync, readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { App } from './App'
import { Arena } from './Arena'
import { practice, type Mode } from '../classes/priest/session'
import { standard, swapSlots, type Preferences } from '../arena/bindings'
import { Backpack, DamageBreakdown, dps, PromptBar, SessionInfo } from './Practice'
import { Settings } from './Menu'
import { CastBar, Effects, Hotbar } from './Casting'
import { hasEngine } from '../combat/wowsims'
import { Icon, spellIcons } from './Icons'

function arena(mode: Mode = 'free') {
  const round = practice({ mode, seconds: 60 })
  return renderToStaticMarkup(<Arena mode={mode} round={round} name="Tester"
    settings={standard} change={() => {}} retry={() => {}} back={() => {}}/>)
}

test('character select offers a single supported specialization and session setup', () => {
  const page = renderToStaticMarkup(<App/>)
  for (const text of ['Character name', 'Shadow Priest', 'DPS', 'Talents', 'Settings', 'Enter Arena',
    'Free practice', 'Priority prompts', 'Timed rotation', 'WoWSims preset']) expect(page).toContain(text)
  expect(page).not.toContain('Start a timed drill')
})

test('the arena presents a bound hotbar, backpack and placeholder resources without a fabricated benchmark', () => {
  const page = arena()
  for (const text of ['Training arena', 'Tester', 'Shadow Word: Pain (1)', 'Mind Flay (5)',
    'Action bar', 'Auto-attack', 'Backpack', 'Health —', 'Mana —', 'Base DPS']) expect(page).toContain(text)
  expect(page).not.toContain('800 DPS')
})

test('priority prompts use the same 3D arena with no DPS readout', () => {
  const page = arena('drill')
  expect(page).toContain('Training arena')
  expect(page).toContain('Priority prompts')
  expect(page).toContain('Target the dummy to start')
  expect(page).not.toContain('Base DPS')
})

test('the backpack uses real preset identifiers and preserves the empty slot', () => {
  const page = renderToStaticMarkup(<Backpack settings={standard} close={() => {}}/>)
  expect(page).toContain('278615')
  expect(page).toContain('2544')
  expect(page).toContain('Empty')
})

test('a missing engine is shown as disabled without blocking manual practice', () => {
  const page = renderToStaticMarkup(<App/>)
  if (!hasEngine()) expect(page).toMatch(/<option[^>]*disabled[^>]*>WoWSims preset · Engine missing/)
  expect(page).toContain('Enter Arena')
})

test('manual casts drive the bar, debuffs and base-damage review, with no expected DPS', () => {
  const round = practice({ mode: 'free', seconds: 60 })
  const still = { yards: 10, moving: false }
  expect(dps(round.read())).toEqual('—')
  round.use(0,0,still)
  round.use(1500,2,still)
  round.tick(2250,still)
  expect(renderToStaticMarkup(<CastBar view={round.read()}/>)).toContain('aria-valuenow="50"')
  expect(renderToStaticMarkup(<Effects view={round.read()}/>)).toContain('Shadow Word: Pain')
  round.tick(3000,still)
  expect(renderToStaticMarkup(<CastBar view={round.read()}/>)).toBe('')
  expect(dps(round.read())).toBe('205.7')
  const report = renderToStaticMarkup(<DamageBreakdown view={round.read()}/>)
  expect(report).toContain('617.2 estimated damage')
  expect(report).toContain('Expected DPS unavailable')
  const info = renderToStaticMarkup(<SessionInfo mode="free" view={round.read()} hits={42}/>)
  expect(info).toContain('205.7')
  expect(info).toContain('42')
})

test('hotbar labels honor remapping and range while the drill keeps four choices', () => {
  const settings = { ...standard, keys: { ...standard.keys, slot5: 'KeyF' } }
  const hud = { armed: false, wand: false, inShootRange: true, selected: true, close: false, yards: 21, hits: 0, visible: true }
  const bar = (mode: Mode) => renderToStaticMarkup(<Hotbar settings={settings} hud={hud} change={() => {}}
    view={practice({ mode, seconds: 60 }).read()} target={() => {}} attack={() => {}} use={() => {}} bag={() => {}}/>)
  expect(bar('free')).toContain('Mind Flay (F)')
  expect(bar('free').match(/data-far="true"/g)).toHaveLength(1)
  expect(bar('drill')).toMatch(/aria-label="Mind Flay \(F\)" disabled/)
})

function drawBar(round: ReturnType<typeof practice>, settings: Preferences = standard) {
  return renderToStaticMarkup(<Hotbar settings={settings} change={() => {}} view={round.read()}
    target={() => {}} attack={() => {}} use={() => {}} bag={() => {}}/>)
}

test('a mid-cast swap moves the spell icon, key and cooldown together without restarting the cast', () => {
  const round = practice({ mode: 'free', seconds: 60 })
  const still = { yards: 10, moving: false }
  round.use(0, 2, still)
  round.tick(750, still)
  const before = renderToStaticMarkup(<CastBar view={round.read()}/>)
  const moved = swapSlots(standard, 2, 0)
  const bar = drawBar(round, moved)
  expect(bar).toMatch(/aria-label="Mind Blast \(1\)"[^>]*draggable="true"[^>]*data-casting="true"/)
  expect(bar.indexOf('Mind Blast (1)')).toBeLessThan(bar.indexOf('Devouring Plague (2)'))
  expect(bar).toContain('Shadow Word: Pain (3)')
  expect(bar.match(/draggable="true"/g)).toHaveLength(5)
  expect(bar).toContain('Drag onto a spell to swap')
  expect(before).toMatch(/class="icon (painted )?blast"/)
  expect(before).toContain('data-channel="false"')
  expect(renderToStaticMarkup(<CastBar view={round.read()}/>)).toEqual(before)
  round.tick(1500, still)
  const blast = drawBar(round, moved).split('Mind Blast (1)')[1]!.split('</button>')[0]
  expect(blast).toContain('<b>8</b>')
  expect(round.read().count).toBe(1)
  expect(round.read().local?.perSpell[2]).toBeCloseTo(490.2)
})

test('channel bar drains across the known tick intervals while Plague applies instantly as a timed effect', () => {
  const round = practice({ mode: 'free', seconds: 60 })
  const still = { yards: 10, moving: false }
  round.use(0, 1, still)
  expect(renderToStaticMarkup(<CastBar view={round.read()}/>)).toBe('')
  expect(renderToStaticMarkup(<Effects view={round.read()}/>)).toContain('Devouring Plague · 24s remaining')
  round.use(1500, 4, still)
  for (const [ms, pct] of [[1500, 100], [2500, 67], [3500, 33]] as const) {
    round.tick(ms, still)
    const bar = renderToStaticMarkup(<CastBar view={round.read()}/>)
    expect(bar).toContain('aria-valuenow="' + pct + '"')
    expect(bar).toContain('data-channel="true"')
    expect(bar.match(/class="cast-tick"/g)).toHaveLength(2)
    expect(bar).toMatch(/class="icon (painted )?flay"/)
  }
  round.tick(4500, still)
  expect(renderToStaticMarkup(<CastBar view={round.read()}/>)).toBe('')
})

test('spells, Shoot and the Priest portrait use their private PNGs when provided', () => {
  const page = arena()
  expect(page).toContain('aria-label="Priest class"')
  expect(page).toContain('aria-label="Auto-attack: Shoot"')
  if (import.meta.env.DEV && existsSync('.local-art/bag-classic.jpg')) {
    expect(page).toContain('data:image/jpeg;base64,' + readFileSync('.local-art/bag-classic.jpg', 'base64'))
  }
  for (const name of [...spellIcons, 'attack', 'priest-frame'] as const) {
    const icon = renderToStaticMarkup(<Icon name={name}/>)
    const path = '.local-art/' + name + '.png'
    if (import.meta.env.DEV && existsSync(path)) {
      const png = readFileSync(path, 'base64')
      expect(icon.includes('data:image/png;base64,' + png), name).toBe(true)
      expect(icon.includes('draggable="false"')).toBe(true)
    } else expect(icon).toContain('painted ' + name)
  }
})

test('a reordered priority drill shows the correct key set, match count and next question', () => {
  const round = practice({ mode: 'drill', seconds: 60 })
  const settings = swapSlots({ ...standard, keys: { ...standard.keys, slot5: 'KeyF' } }, 4, 0)
  const prompt = (selected: boolean) =>
    renderToStaticMarkup(<PromptBar view={round.read()} settings={settings} selected={selected}/>)
  expect(prompt(false)).toContain('Select the dummy to start the clock')
  expect(prompt(true)).toContain('Choice 1 · Press F / 2 / 3 / 4')
  expect(drawBar(round, settings)).toMatch(/aria-label="Mind Flay \(1\)" disabled/)
  expect(drawBar(round, settings)).toContain('Shadow Word: Pain (F)')
  round.use(2000, 0)
  expect(prompt(true)).toContain('Choice 2')
  expect(prompt(false)).toContain('Retarget to answer')
  const meter = renderToStaticMarkup(<SessionInfo view={round.read()} hits={0} mode="drill"/>)
  expect(meter).toContain(round.read().matchedCount + ' / 1')
  const setup = renderToStaticMarkup(<Settings settings={settings} change={() => {}}/>)
  expect(setup).toContain('Slot 1 · Mind Flay')
  expect(setup.includes('Shadow Word: Pain · Key 1 · F')).toBe(true)
  expect(setup.includes('Shadow Word: Pain · Key 2 · Unbound')).toBe(true)
})

test('spell damage is yellow and auto-attack hit feedback is white', () => {
  const arenaStyles = atob(readFileSync('src/ui/arena.css', 'base64'))
  expect(arena().includes('class="auto-hit"')).toBe(true)
  expect(arenaStyles).toMatch(/\.damage\s*\{[^}]*color:#ffdf42/)
  expect(arenaStyles).toMatch(/\.auto-hit\s*\{[^}]*color:#fff\s*\}/)
  expect(arenaStyles).not.toMatch(/\.damage\.slot/)
})

test('Rank 9 Mind Blast tooltip and displayed hit use the same pinned Shadow power estimate', () => {
  const round = practice({ mode: 'free', seconds: 60, stats: { level: 60, shadowPower: 250 } })
  const aim = { yards: 20, moving: false }
  expect(drawBar(round)).toContain('597.5 estimated damage')
  expect(round.use(0, 2, aim).accepted).toBe(true)
  round.tick(1500, aim)
  expect(round.collect()[0]?.amount).toBeCloseTo(597.45, 3)
  expect(round.read().local?.total).toBeCloseTo(597.45, 3)
})
