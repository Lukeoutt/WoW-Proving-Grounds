import { approvedPriestAsset, hasAvatar, privateModelPath } from './exportedAvatar'

export type Body = string
export type Wear = { chest: number, feet: number }
export type Outfit = { classId: string, body: Body, gear: Wear, asset: string, build: string }
export const gearBuild = '1.60.1.71619'
export const firstPriest: Outfit = {
  classId:'priest',body:'human-male',gear:{chest:14154,feet:59},asset:approvedPriestAsset,build:gearBuild,
}

type Record = { slot: keyof Wear, displayId: number, name: string | null }
export type GearIndex = { schema: number, build: string, records: { [id: string]: Record } }
let db: Promise<GearIndex | undefined> | undefined
export function localGear() {
  const url = privateModelPath('gear-'+gearBuild+'.json')
  if(!url) return
  db ??= fetch(url).then(async response=>{
    if(!response.ok) return undefined
    const value: GearIndex = await response.json()
    if(value.schema===1 && value.build===gearBuild) return value
  }).catch(()=>undefined)
  return db
}

export function resolveOutfit(gear: Wear, outfits: readonly Outfit[], available: (asset: string)=>boolean,
  base = firstPriest): Outfit | undefined {
  return outfits.find(row=>row.classId===base.classId && row.body===base.body &&
    row.build===gearBuild && row.gear.chest===gear.chest && row.gear.feet===gear.feet && available(row.asset))
}

export async function configuredOutfit(gear: Wear) {
  const defaults = resolveOutfit(gear,[firstPriest],hasAvatar)
  if (defaults) return defaults
  const url = privateModelPath('outfits.json')
  if (!url) return
  try {
    const response = await fetch(url)
    if (!response.ok) return
    const { outfits } = await response.json() as { outfits?: Outfit[] }
    if (Array.isArray(outfits)) return resolveOutfit(gear,outfits,hasAvatar)
  } catch {
    // The optional registry may be absent or incomplete between exports.
  }
}
