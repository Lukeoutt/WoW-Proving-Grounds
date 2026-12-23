import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { approvedPriestAsset, avatarMotion, poseFrames, type Clip } from './exportedAvatar'
import { frameSummary } from './frameStats'
import { footstepYards, jumpVelocity, spawn, stridePerYard } from './world'
import { firstPriest, gearBuild, resolveOutfit } from './gearAppearance'

test('animation follows world stride, launch, descent, landing and cast events', () => {
  const w=spawn()
  expect(avatarMotion(w,undefined,0).clip).toBe('idle')
  w.walking=true
  w.stride=footstepYards*stridePerYard
  expect(avatarMotion(w,undefined,0)).toMatchObject({clip:'run',cycles:.5})
  expect(avatarMotion({...w,y:.01,vertical:jumpVelocity-.1},undefined,0).clip).toBe('launch')
  expect(avatarMotion({...w,y:.2,vertical:-1},undefined,0).clip).toBe('jump')
  expect(avatarMotion(w,undefined,0,.1).clip).toBe('land')
  expect(avatarMotion(w,undefined,0,.23).clip).toBe('run')
  expect(avatarMotion(w,{slot:2,duration:1.5,elapsed:.7},0).clip).toBe('prepare')
  expect(avatarMotion(w,{slot:2,duration:1.5,elapsed:1.6},0).clip).toBe('release')
  expect(avatarMotion(w,{slot:4,duration:3,elapsed:1.7},0).clip).toBe('channel')
  const clip={file:'run.bin',source:'run',duration:.667,frames:25}
  expect(poseFrames(clip,.667,true).start).toBe(0)
  expect(poseFrames(clip,1,false).end).toBe(24)
})

test('only equivalent body, build and complete wearable IDs resolve to a present asset', () => {
  const variant={...firstPriest,asset:'variant',gear:{chest:12345,feet:59}}
  expect(resolveOutfit(variant.gear,[firstPriest,variant],id=>id==='variant')).toBe(variant)
  expect(resolveOutfit({...variant.gear,feet:0},[variant],()=>true)).toBeUndefined()
  expect(resolveOutfit(variant.gear,[{...variant,build:'1.60.1.99999'}],()=>true)).toBeUndefined()
  expect(resolveOutfit(variant.gear,[{...variant,body:'human-female'}],()=>true)).toBeUndefined()
  expect(resolveOutfit(variant.gear,[variant],()=>false)).toBeUndefined()
  expect(firstPriest.build).toBe(gearBuild)
})

test('frame pacing reports median, tail and long frames distinctly', () => {
  expect(frameSummary([])).toBeUndefined()
  expect(frameSummary([16,17,16,42,20])).toMatchObject({median:17,p95:42,long:1,frames:5})
})

const bundle='.local-models/'+approvedPriestAsset+'/'
const binary=(name:string)=>Uint8Array.from(atob(readFileSync(bundle+name,'base64')),c=>c.charCodeAt(0)).buffer
test.skipIf(approvedPriestAsset!=='human-priest-whitemane')(
  'the local Whitemane pack binds the hat, both shoulders and both staff meshes to moving joints', () => {
    const info=JSON.parse(new TextDecoder().decode(binary('avatar.json'))) as {
      joints:number, clips:Record<string,Clip>, equipment:{slot:string,paletteIndex:number}[]
    }
    expect(info.equipment.map(part=>part.slot).sort()).toEqual([
      'Head','Main-hand','Main-hand','Shoulder (L)','Shoulder (R)',
    ])
    const joints=new Set(info.equipment.map(part=>part.paletteIndex))
    expect(joints.size).toBe(4)
    const vertices=new Float32Array(binary('mesh.bin'))
    const bound=new Set<number>()
    for(let i=0;i<vertices.length;i+=16) {
      if(vertices[i+12]===1) bound.add(vertices[i+8]!)
    }
    for(const joint of joints) expect(bound.has(joint)).toBe(true)
    const stride=info.joints*16+4
    for(const key of ['run','prepare','release','channel']) {
      const clip=info.clips[key]!
      const data=new Float32Array(binary(clip.file))
      const frame=Math.floor(clip.frames/3)*stride
      for(const joint of joints) {
        const start=joint*16
        const first=data.subarray(start,start+16)
        expect(first.some((value,i)=>Math.abs(value-data[frame+start+i]!)>.001),key).toBe(true)
      }
    }
  },
)

test.skipIf(!approvedPriestAsset || !existsSync(bundle+'avatar.json'))(
  'approved local clips actually move weighted skin vertices and have intact atlas references', () => {
    const info=JSON.parse(new TextDecoder().decode(binary('avatar.json'))) as {
      joints:number,vertexCount:number,textures:string[],clips:Record<string,Clip>
    }
    const vertices=new Float32Array(binary('mesh.bin'))
    expect(vertices.length).toBe(info.vertexCount*16)
    expect(info.textures.length).toBeGreaterThan(0)
    expect(info.textures.every(file=>existsSync(bundle+file))).toBe(true)
    const stride=info.joints*16+4
    for (const key of ['idle','run','back','left','right','jump','launch','land','prepare','release','channel']) {
      const clip=info.clips[key]!
      expect(clip, key).toBeDefined()
      const data=new Float32Array(binary(clip.file))
      expect(data.length).toBe(stride*clip.frames)
      const frame=Math.floor(clip.frames/3)*stride
      let largest=0
      for(let i=0;i<vertices.length;i+=16) {
        const delta=[0,0,0]
        for(let j=0;j<4;j++) {
          const joint=vertices[i+8+j]!*16, weight=vertices[i+12+j]!
          for(let k=0;k<3;k++) {
            const r=joint+k
            delta[k]=delta[k]!+weight*(
              (data[frame+r]!-data[r]!)*vertices[i]!+
              (data[frame+r+4]!-data[r+4]!)*vertices[i+1]!+
              (data[frame+r+8]!-data[r+8]!)*vertices[i+2]!+
              data[frame+r+12]!-data[r+12]!)
          }
        }
        largest=Math.max(largest,Math.hypot(...delta))
      }
      expect(largest,key).toBeGreaterThan(.006)
      expect(largest,key).toBeLessThan(4)
    }
  },
)
