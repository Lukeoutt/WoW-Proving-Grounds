import candidate from '../../docs/references/candidate.url.txt?raw'
import type { TrialSeconds } from '../encounters/stationary'

type Button = { ID: number; Ready: boolean; Cooldown: number; Active: number }
export type Snapshot = {
  At: number
  Busy: number
  Casting: number
  GCD: number
  CastLeft: number
  Health: number
  MaxHealth: number
  Mana: number
  MaxMana: number
  Accepted: boolean
  Buttons: Button[]
  Damage?: number
  SpellDamage?: number[]
  Level?: number
  TargetLevel?: number
  Stats?: { Intellect: number, Spirit: number, SpellPower: number, ShadowPower: number }
}

type Step = (atOrProfile: number | string, actionOrDuration: number) => string
type GoRuntime = {
  importObject: WebAssembly.Imports
  run(instance: WebAssembly.Instance): Promise<void>
}
declare global {
  const __HAS_WOWSIMS__: boolean
  interface Window {
    Go?: new () => GoRuntime
    shadowStep?: Step
    embeddedPlayer?: string
  }
}

export function hasEngine() {
  return __HAS_WOWSIMS__ || (typeof window !== 'undefined' && !!window.embeddedPlayer && !!window.Go)
}

async function loadEngine(): Promise<Step> {
  if (!window.Go) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = './engine/wasm_exec.js'
      script.onload = () => resolve()
      script.onerror = () => reject(new Error('No local Go loader'))
      document.head.appendChild(script)
    })
  }
  if (!window.Go) throw new Error('Go loader unavailable')
  const bytes = window.embeddedPlayer
    ? Uint8Array.from(atob(window.embeddedPlayer), c => c.charCodeAt(0))
    : new Uint8Array(await (await fetch('./engine/player.gz')).arrayBuffer())
  // Vite serves .gz with Content-Encoding, so fetch can already return WASM.
  // Static hosts and the embedded file may instead supply compressed bytes.
  const moduleBytes = bytes[0] === 0x1f && bytes[1] === 0x8b
    ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : bytes.buffer
  const runtime = new window.Go()
  const { instance } = await WebAssembly.instantiate(moduleBytes, runtime.importObject)
  void runtime.run(instance)
  if (!window.shadowStep) throw new Error('Missing interactive bridge')
  return window.shadowStep
}

let engine: Promise<Step> | undefined
export async function startEngine(seconds: TrialSeconds) {
  if (!hasEngine()) throw new Error('WoWSims files unavailable')
  const step = await (engine ??= loadEngine().catch(error => {
    engine = undefined
    throw error
  }))
  const status = step(candidate.trim().split('#')[1]!, seconds)
  if (status !== 'ready') throw new Error(status)
  return (ms: number, action = -1): Snapshot => {
    const result = step(Math.min(seconds * 1000, Math.floor(ms)), action)
    if (!result.startsWith('{')) throw new Error(result)
    return JSON.parse(result)
  }
}
