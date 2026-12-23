import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import console from 'node:console'
import {URL,fileURLToPath} from 'node:url'

// wow.export uses semicolon delimiters and can quote localized names and descriptions.
export function rows(contents) {
  const result=[]
  let row=[], cell='', quoted=false
  for(let i=0;i<contents.length;i++) {
    const c=contents[i]
    if(c==='"') {
      if(quoted && contents[i+1]==='"') { cell+='"'; i++ }
      else quoted=!quoted
    } else if(!quoted && c===';') {
      row.push(cell); cell=''
    } else if(!quoted && c==='\n') {
      row.push(cell.replace(/\r$/,''))
      result.push(row); row=[]; cell=''
    } else cell+=c
  }
  if(quoted) throw new Error('Unterminated quoted CSV field')
  if(cell || row.length) result.push([...row,cell.replace(/\r$/,'')])
  const header=result.shift()?.map(x=>x.replace(/^\uFEFF/,''))
  if(!header) throw new Error('No CSV header')
  return result.filter(x=>x.length!==1 || x[0]!=='').map((values,i)=>{
    if(values.length!==header.length) throw new Error('Malformed CSV row '+(i+2))
    return Object.fromEntries(header.map((name,i)=>[name,values[i]]))
  })
}

const lookup = (table,field) => new Map(table.map(row=>[Number(row[field]),row]))
function grouped(table, field) {
  const map=new Map()
  for(const row of table) {
    const id=Number(row[field])
    if(!map.has(id)) map.set(id,[])
    map.get(id).push(row)
  }
  return map
}
const slots = new Map([[5,'chest'],[20,'chest'],[8,'feet']])
export function indexGear(tables,build) {
  const items=lookup(tables.Item,'ID'), names=lookup(tables.ItemSparse,'ID')
  const appearances=lookup(tables.ItemAppearance,'ID'), displays=lookup(tables.ItemDisplayInfo,'ID')
  const modifications=grouped(tables.ItemModifiedAppearance,'ItemID')
  const materials=grouped(tables.ItemDisplayInfoMaterialRes,'ItemDisplayInfoID')
  const modelMaterials=grouped(tables.ItemDisplayInfoModelMatRes,'ItemDisplayInfoID')
  const coverage={ items:items.size, names:names.size, recognizedSlots:0, joined:0, missing:0,
    ambiguous:0, nameConflicts:0, inventoryCounts:{} }
  const records={}
  for(const [id,item] of items) {
    const type=Number(item.InventoryType)
    coverage.inventoryCounts[type]=(coverage.inventoryCounts[type]??0)+1
    const slot=slots.get(type)
    if(!slot) continue
    coverage.recognizedSlots++
    const mod=(modifications.get(id)??[]).filter(row=>Number(row.ItemAppearanceModifierID)===0)
    const set=new Set(mod.map(row=>Number(row.ItemAppearanceID)))
    if(set.size>1) { coverage.ambiguous++; continue }
    const appearance=appearances.get([...set][0])
    const display=displays.get(Number(appearance?.ItemDisplayInfoID))
    if(!appearance || !display) { coverage.missing++; continue }
    const name=names.get(id)
    if(name?.InventoryType && Number(name.InventoryType)!==type) coverage.nameConflicts++
    const displayId=Number(display.ID)
    records[id]={name:name?.Display_lang || null,slot,inventoryType:type,classId:Number(item.ClassID),
      subclassId:Number(item.SubclassID),material:Number(item.Material),appearanceId:Number(appearance.ID),displayId,
      iconId:Number(appearance.DefaultIconFileDataID),
      geosetGroups:display.GeosetGroup.split(',').map(Number),
      attachmentGroups:display.AttachmentGeosetGroup.split(',').map(Number),
      modelResources:display.ModelResourcesID.split(',').map(Number),
      modelMaterialResources:display.ModelMaterialResourcesID.split(',').map(Number),
      bodyMaterials:(materials.get(displayId)??[]).map(r=>[Number(r.ComponentSection),Number(r.MaterialResourcesID)]),
      modelMaterials:(modelMaterials.get(displayId)??[]).map(r=>[Number(r.ModelIndex),Number(r.TextureType),Number(r.MaterialResourcesID)]),
    }
    coverage.joined++
  }
  return {schema:1,build,coverage,records}
}

if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const [source,build]=process.argv.slice(2)
  if(!source || !/^1\.60\.1\.\d+$/.test(build??'')) throw new Error('Usage: node scripts/index-gear.mjs <CSV folder> <Forever client build>')
  const keys=['Item','ItemSparse','ItemModifiedAppearance','ItemAppearance','ItemDisplayInfo',
    'ItemDisplayInfoMaterialRes','ItemDisplayInfoModelMatRes']
  const tables=Object.fromEntries(keys.map(key=>[key,rows(fs.readFileSync(path.join(source,key+'.csv'),'utf8'))]))
  const data=indexGear(tables,build)
  const out=fileURLToPath(new URL('../.local-models/',import.meta.url))
  fs.mkdirSync(out,{recursive:true})
  fs.writeFileSync(path.join(out,'gear-'+build+'.json'),JSON.stringify(data)+'\n',{flag:'wx'})
  console.log('Rows',Object.fromEntries(keys.map(key=>[key,tables[key].length])))
  console.log('Coverage',data.coverage)
  for(const id of [14154,59]) console.log(id,data.records[id])
}
