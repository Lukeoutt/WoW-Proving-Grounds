import { useEffect, useState } from 'react'
import { configuredOutfit, localGear, type GearIndex, type Outfit } from '../arena/gearAppearance'

export function Wardrobe({ outfit, apply }: { outfit: Outfit, apply: (next: Outfit) => Promise<boolean> }) {
  const [chest,setChest]=useState(String(outfit.gear.chest))
  const [feet,setFeet]=useState(String(outfit.gear.feet))
  const [index,setIndex]=useState<GearIndex>()
  const [status,setStatus]=useState('')
  const [pending,setPending]=useState(false)
  useEffect(()=>{
    let ignore=false
    void localGear()?.then(data=>{if(!ignore) setIndex(data)})
    return ()=>{ignore=true}
  },[])
  const record=(id:string,slot:'chest'|'feet')=>{
    const item=index?.records[id]
    return item?.slot===slot ? (item.name ?? 'Item '+id)+' · Display '+item.displayId :
      index ? 'No verified '+slot+' display for this ID.' : 'Local appearance index unavailable.'
  }
  async function change() {
    if(pending) return
    const gear={chest:Number(chest),feet:Number(feet)}
    if(!Object.values(gear).every(id=>Number.isSafeInteger(id)&&id>0)) {
      setStatus('Enter a positive item ID for both slots.')
      return
    }
    setPending(true)
    try {
      const next=await configuredOutfit(gear)
      if(!next) {
        setStatus('No composed model is available for those two items on this body. Your current appearance is still equipped.')
        return
      }
      setStatus(await apply(next) ? 'Appearance equipped.' : 'The model could not load. Your current appearance is still equipped.')
    } finally { setPending(false) }
  }
  return <details>
    <summary>Character appearance</summary>
    <p>Wearing chest #{outfit.gear.chest} and feet #{outfit.gear.feet}. This preview changes the model only.</p>
    <label>Chest item ID<input type="number" min="1" step="1" value={chest} onChange={e=>setChest(e.target.value)}/></label>
    <small>{record(chest,'chest')}</small>
    <label>Feet item ID<input type="number" min="1" step="1" value={feet} onChange={e=>setFeet(e.target.value)}/></label>
    <small>{record(feet,'feet')}</small>
    <button className="subtle" onClick={()=>void change()} disabled={pending}>{pending?'Loading appearance…':'Equip appearance'}</button>
    {status && <p role="status">{status}</p>}
  </details>
}
