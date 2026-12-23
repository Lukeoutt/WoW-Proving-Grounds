export const defaults = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', strafeLeft: 'KeyQ', strafeRight: 'KeyE',
  jump: 'Space', target: 'Tab', attack: 'KeyT', reset: 'KeyR', bag: 'KeyB',
  slot1: 'Digit1', slot2: 'Digit2', slot3: 'Digit3', slot4: 'Digit4', slot5: 'Digit5',
}
export type Binding = keyof typeof defaults
export const bindings = Object.keys(defaults) as Binding[]
export const slots = ['slot1', 'slot2', 'slot3', 'slot4', 'slot5'] as const
// Positions own the keys. The order maps positions to stable action IDs, so
// timers, animations and results stay with the same spell when it moves.
export type Preferences = { keys: Record<Binding, string>, speed: number, order: readonly number[],
  volume?: number, muted?: boolean, secondary?: Partial<Record<Binding, string>>,
  showMinimap?: boolean, showDamage?: boolean, showNameplate?: boolean, renderScale?: number, showFrameStats?: boolean }
export type BindingSlot = { action: Binding, column: 'keys' | 'secondary' }
export const defaultVolume = .6
export const standard: Preferences = { keys: defaults, speed: 1, order: slots.map((_, i) => i) }

export const keyLabel = (code: string) => code.replace(/^(Key|Digit|Arrow)/, '')
export const spellKey = (settings: Preferences, id: number) =>
  keyLabel(settings.keys[slots[settings.order.indexOf(id)]!])

export function boundKey(settings: Preferences, slot: BindingSlot) {
  return settings[slot.column]?.[slot.action]
}

export function findBinding(settings: Preferences, code: string): BindingSlot | undefined {
  const primary = bindings.find(action => settings.keys[action] === code)
  if (primary) return { action: primary, column: 'keys' }
  const secondary = bindings.find(action => settings.secondary?.[action] === code)
  if (secondary) return { action: secondary, column: 'secondary' }
}

export function swapSlots(settings: Preferences, a: number, b: number): Preferences {
  const order = [...settings.order]
  if (a === b || order[a] === undefined || order[b] === undefined) return settings
  const prior = order[a]
  order[a] = order[b]
  order[b] = prior
  return { ...settings, order }
}

const allowed = (code: string) => /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Tab)$/.test(code)

export function setBindingSlot(settings: Preferences, slot: BindingSlot, code: string): Preferences | string {
  if (!allowed(code)) {
    return 'Use a letter, number, arrow, Space or Tab.'
  }
  const inUse = findBinding(settings, code)
  if (inUse && (inUse.action !== slot.action || inUse.column !== slot.column)) {
    return keyLabel(code) + ' is already bound. Choose a different key.'
  }
  return writeKey(settings, slot, code)
}

function writeKey(settings: Preferences, slot: BindingSlot, code: string) {
  return { ...settings, [slot.column]: { ...settings[slot.column], [slot.action]: code } }
}

export function clearSecondary(settings: Preferences, action: Binding): Preferences {
  const secondary = { ...settings.secondary }
  delete secondary[action]
  return { ...settings, secondary }
}

export function swapBindingSlots(settings: Preferences, a: BindingSlot, b: BindingSlot): Preferences {
  const x = boundKey(settings, a), y = boundKey(settings, b)
  return x && y ? writeKey(writeKey(settings, a, y), b, x) : settings
}

export function rebind(settings: Preferences, action: Binding, code: string): Preferences | string {
  return setBindingSlot(settings, { action, column: 'keys' }, code)
}

export function swapKeys(settings: Preferences, a: Binding, b: Binding): Preferences {
  const { keys } = settings
  return { ...settings, keys: { ...keys, [a]: keys[b], [b]: keys[a] } }
}

const preferencesKey = 'starfall-court.controls.v1'

export function readPreferences(): Preferences {
  try {
    const saved = window.localStorage.getItem(preferencesKey)
    if (!saved) return standard
    const { speed, order, keys, volume, muted, secondary, showMinimap, showDamage, showNameplate, renderScale, showFrameStats } = JSON.parse(saved)
    if (!Number.isFinite(speed) || speed < .2 || speed > 2.5 ||
        !Array.isArray(order) || order.length !== slots.length ||
        !standard.order.every(id => order.includes(id))) return standard
    const values = bindings.map(action => keys[action])
    if (!values.every(code => typeof code === 'string' && allowed(code)) ||
        new Set(values).size !== bindings.length) return standard
    const alternatives: Partial<Record<Binding, string>> = {}
    const used = new Set(values)
    for (const action of bindings) {
      const code = secondary?.[action]
      if (typeof code === 'string' && allowed(code) && !used.has(code)) {
        alternatives[action] = code
        used.add(code)
      }
    }
    return { speed, order, keys,
      ...(Object.keys(alternatives).length ? { secondary: alternatives } : {}),
      ...(typeof volume === 'number' && volume >= 0 && volume <= 1 ? { volume } : {}),
      ...(typeof muted === 'boolean' ? { muted } : {}),
      ...(typeof showMinimap === 'boolean' ? { showMinimap } : {}),
      ...(typeof showDamage === 'boolean' ? { showDamage } : {}),
      ...(typeof showNameplate === 'boolean' ? { showNameplate } : {}),
      ...(typeof showFrameStats === 'boolean' ? { showFrameStats } : {}),
      ...([.65, .8, 1].includes(renderScale) ? { renderScale } : {}),
    }
  } catch {
    return standard
  }
}

export function savePreferences(settings: Preferences) {
  try {
    window.localStorage.setItem(preferencesKey, JSON.stringify(settings))
    return true
  } catch {
    // Private browsing or a storage quota must never prevent a remap.
    return false
  }
}
