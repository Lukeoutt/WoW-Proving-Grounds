import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import console from 'node:console'
import { URL } from 'node:url'
import { fileURLToPath } from 'node:url'

const clips = {
  idle: 'Stand', walk: 'Walk', run: 'Run', back: 'Walkbackwards', left: 'ShuffleLeft',
  right: 'ShuffleRight', jump: 'Jump', launch: 'JumpStart', land: 'JumpEnd',
  prepare: 'ReadySpellDirected', release: 'SpellCastDirected',
  channel: 'ChannelCastDirected', melee: 'AttackUnarmed', shoot: 'AttackThrown',
}
const fail = message => { throw new Error(message) }
const identity = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]
const axis = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }
const sizes = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }
const mul = (a,b) => {
  const out = Array(16)
  for (let j=0;j<4;j++) for (let i=0;i<4;i++) {
    out[j*4+i] = a[i]*b[j*4] + a[4+i]*b[j*4+1] + a[8+i]*b[j*4+2] + a[12+i]*b[j*4+3]
  }
  return out
}
function trs(t = [0,0,0], q = [0,0,0,1], s = [1,1,1]) {
  const [x,y,z,w] = q, [a,b,c] = s
  return [
    (1-2*(y*y+z*z))*a, 2*(x*y+w*z)*a, 2*(x*z-w*y)*a, 0,
    2*(x*y-w*z)*b, (1-2*(x*x+z*z))*b, 2*(y*z+w*x)*b, 0,
    2*(x*z+w*y)*c, 2*(y*z-w*x)*c, (1-2*(x*x+y*y))*c, 0,
    ...t,1,
  ]
}
function sample(t, times, values, width, rotation, step) {
  let lo=0, hi=times.length-1
  while (hi-lo>1) {
    const mid=(lo+hi)>>1
    if (times[mid]<=t) lo=mid
    else hi=mid
  }
  const f = step || times[hi]===times[lo] ? 0 : Math.max(0, Math.min(1, (t-times[lo])/(times[hi]-times[lo])))
  const a=values.slice(lo*width,lo*width+width), b=values.slice(hi*width,hi*width+width)
  if (!rotation) return a.map((x,i)=>x*(1-f)+b[i]*f)
  const dot=a.reduce((sum,x,i)=>sum+x*b[i],0)
  const sign=dot<0?-1:1
  const theta=Math.acos(Math.min(1,Math.abs(dot)))
  const sin=Math.sin(theta)
  const mixA=sin<1e-5?1-f:Math.sin((1-f)*theta)/sin
  const mixB=sin<1e-5?f:Math.sin(f*theta)/sin
  const blend=a.map((x,i)=>x*mixA+b[i]*mixB*sign)
  const len=Math.hypot(...blend)
  return len ? blend.map(x=>x/len) : [0,0,0,1]
}

const [source, assetId, rawModel, exportRoot, ...unexpected] = process.argv.slice(2)
if (!source || !/^[a-z][a-z0-9-]{1,63}$/.test(assetId ?? '') || !!rawModel!==!!exportRoot || unexpected.length) {
  fail('Usage: node scripts/pack-avatar.mjs <supplied.gltf> <appearance-id> [<raw.m2> <export-root>]')
}
const origin=path.dirname(path.resolve(source))
const out=path.join(fileURLToPath(new URL('../.local-models/', import.meta.url)),assetId)
if (fs.existsSync(out)) fail('Use a new appearance ID. The existing bundle was preserved.')
function dependency(uri) {
  if (typeof uri!=='string' || !/^[\w.-]+$/.test(uri) || uri==='.' || uri==='..') fail('Expected a local sibling asset: '+uri)
  return path.join(origin,uri)
}
function materialFile(uri) {
  if (!exportRoot) return dependency(uri)
  if (typeof uri!=='string' || /^[\\/]|:/.test(uri)) fail('Expected a relative texture file')
  const file=fs.realpathSync(path.resolve(origin,uri.replaceAll('\\','/')))
  const relative=path.relative(fs.realpathSync(exportRoot),file)
  if (relative.startsWith('..') || path.isAbsolute(relative)) fail('Texture is outside the export folder')
  return file
}
const gltf=JSON.parse(fs.readFileSync(source,'utf8'))
if (gltf.asset.version!=='2.0' || gltf.skins?.length!==1) fail('Expected a v2 glTF with one skin')
const skin=gltf.skins[0], buffers=new Map()
function accessor(id) {
  const a=gltf.accessors[id], view=gltf.bufferViews[a.bufferView]
  const kind=a.componentType, bytes=sizes[kind], width=axis[a.type]
  if (!bytes || !width || a.sparse) fail('Unsupported accessor '+id)
  const start=(view.byteOffset??0)+(a.byteOffset??0), stride=view.byteStride??width*bytes
  if (!buffers.has(view.buffer)) {
    const spec=gltf.buffers[view.buffer], b=fs.readFileSync(dependency(spec.uri))
    if (b.length<spec.byteLength) fail('Incomplete export: '+spec.uri)
    buffers.set(view.buffer,b)
  }
  const data=buffers.get(view.buffer)
  const read = i => kind===5126 ? data.readFloatLE(i) : kind===5121 ? data[i] :
    kind===5123 ? data.readUInt16LE(i) : data.readUInt32LE(i)
  return { count:a.count,width, get(i,c=0) {
    if (i<0 || i>=a.count) fail('Out-of-range accessor index')
    const value=read(start+i*stride+c*bytes)
    if (!Number.isFinite(value)) fail('Invalid accessor value')
    return a.normalized ? value/(2**(8*bytes)-1) : value
  } }
}
const inverse=accessor(skin.inverseBindMatrices)
const equipmentSlots={Head:11,'Shoulder (L)':6,'Shoulder (R)':5,'Main-hand':1}
const attachments=new Map()
if(rawModel) {
  // This is the embedded MD20 v272 layout used by the supplied Forever export.
  // Compare bind pivots so another body or skeleton order cannot be mixed in.
  const m2=fs.readFileSync(rawModel)
  const data=m2.subarray(8,8+m2.readUInt32LE(4))
  if (m2.toString('ascii',0,4)!=='MD21' || data.toString('ascii',0,4)!=='MD20' ||
    data.readUInt32LE(4)!==272 || data.readUInt32LE(44)!==skin.joints.length) fail('Incompatible M2 attachment source')
  const boneOffset=data.readUInt32LE(48)
  for(let joint=0;joint<skin.joints.length;joint++) {
    const pivot=boneOffset+88*joint+76
    const bind=[-data.readFloatLE(pivot),-data.readFloatLE(pivot+8),data.readFloatLE(pivot+4)]
    if(bind.some((value,i)=>!Number.isFinite(value) || Math.abs(value-inverse.get(joint,i+12))>1e-5)) {
      fail('M2 and glTF bind pivots differ at joint '+joint)
    }
  }
  const count=data.readUInt32LE(240), table=data.readUInt32LE(244)
  const lookupCount=data.readUInt32LE(248), lookup=data.readUInt32LE(252)
  for(const [slot,id] of Object.entries(equipmentSlots)) {
    if (id>=lookupCount) fail('Attachment lookup misses '+slot)
    const row=data.readInt16LE(lookup+2*id)
    const offset=table+40*row
    if(row<0 || row>=count || data.readUInt32LE(offset)!==id) fail('Invalid attachment lookup '+slot)
    const joint=data.readUInt16LE(offset+4)
    const position=[data.readFloatLE(offset+8),data.readFloatLE(offset+16),-data.readFloatLE(offset+12)]
    if(joint>=skin.joints.length || position.some(value=>!Number.isFinite(value))) fail('Invalid attachment '+slot)
    attachments.set(slot,{joint,position})
  }
}

const vertices=[], indices=[], parts=[], paletteSet=new Map(), textures=[], equipment=[]
const bounds=[Infinity,-Infinity]
for(const node of gltf.nodes.filter(n=>n.mesh!==undefined)) {
  const slot=/^(.+)_Item[0-9]+_[0-9]+$/.exec(node.name)?.[1]
  const attachment=node.skin===undefined && slot && attachments.get(slot)
  if((node.skin!==0 && !attachment) || node.translation || node.rotation || node.scale || node.matrix) fail('Unsupported mesh transform: '+node.name)
  if(attachment) equipment.push({node:node.name,slot,joint:attachment.joint,position:attachment.position})
  for(const p of gltf.meshes[node.mesh].primitives) {
    if(p.mode!==undefined && p.mode!==4) fail('Expected triangles')
    const a=p.attributes, [pos,norm,uv]=['POSITION','NORMAL','TEXCOORD_0'].map(k=>accessor(a[k]))
    const joints=attachment?undefined:accessor(a.JOINTS_0), weights=attachment?undefined:accessor(a.WEIGHTS_0)
    const local=new Map(), ix=accessor(p.indices)
    const material=gltf.materials[p.material]
    const tex=material?.pbrMetallicRoughness?.baseColorTexture
    if (!tex || (tex.texCoord??0)!==0) fail('Expected baked base-color atlas on TEXCOORD_0')
    const image=gltf.images[gltf.textures[tex.index].source]
    const texFile=materialFile(image.uri)
    let texture=textures.indexOf(texFile)
    if (texture<0) { texture=textures.length; textures.push(texFile) }
    parts.push({ texture, offset:indices.length, count:ix.count })
    for (let i=0;i<ix.count;i++) {
      const j=ix.get(i)
      if (!local.has(j)) {
        local.set(j,vertices.length/16)
        if(!attachment) {
          const y=pos.get(j,1)
          bounds[0]=Math.min(bounds[0],y); bounds[1]=Math.max(bounds[1],y)
        }
        for(let k=0;k<3;k++) vertices.push(pos.get(j,k)+(attachment?attachment.position[k]:0))
        for(const attr of [norm,uv]) for(let k=0;k<attr.width;k++) vertices.push(attr.get(j,k))
        const ws=weights?[0,1,2,3].map(k=>weights.get(j,k)):[1,0,0,0]
        const sum=ws.reduce((a,b)=>a+b,0)
        if (!sum) fail('Unweighted skin vertex')
        for(let k=0;k<4;k++) {
          const joint=attachment?attachment.joint:joints.get(j,ws[k]?k:ws.findIndex(w=>w>0))
          if(joint>=skin.joints.length) fail('Invalid joint')
          if(!paletteSet.has(joint)) paletteSet.set(joint,paletteSet.size)
          vertices.push(paletteSet.get(joint))
        }
        vertices.push(...ws.map(w=>w/sum))
      }
      indices.push(local.get(j))
    }
  }
}
const bones=[...paletteSet.keys()].map(j=>skin.joints[j])
const inverseMatrices=[...paletteSet.keys()].map(j=>Array.from({length:16},(_,i)=>inverse.get(j,i)))
const parents=gltf.nodes.map(()=>-1)
gltf.nodes.forEach((n,i)=>n.children?.forEach(child=>{parents[child]=i}))
const hand=gltf.nodes.findIndex(n=>n.name==='bone_HandL')
const rate=24, metadata={}
const positionSpan=bounds[1]-bounds[0]
if(!Number.isFinite(positionSpan)||positionSpan<=0) fail('No usable mesh')
const files=new Map()
for(const [key,name] of Object.entries(clips)) {
  const clip=gltf.animations.find(a=>a.name.startsWith(name+' (') && a.name.endsWith('variation 0)'))
  if(!clip) continue
  const channels=clip.channels.map(c=>{
    const {input,output,interpolation}=clip.samplers[c.sampler]
    if (interpolation && interpolation!=='LINEAR' && interpolation!=='STEP') fail('Unsupported animation interpolation')
    const t=accessor(input), v=accessor(output)
    if (t.count!==v.count || !['translation','rotation','scale'].includes(c.target.path)) fail('Unsupported animation track')
    return { node:c.target.node, path:c.target.path, width:v.width, step:interpolation==='STEP',
      times:Array.from({length:t.count},(_,i)=>t.get(i)),
      values:Array.from({length:v.count*v.width},(_,i)=>v.get(Math.floor(i/v.width),i%v.width)) }
  })
  const duration=Math.max(...channels.map(c=>c.times.at(-1)))
  if(!(duration>0&&duration<60)) fail('Unexpected clip duration')
  const frames=Math.ceil(duration*rate)+1
  const length=bones.length*16+4
  const packed=new Float32Array(length*frames)
  let changed=false
  for(let f=0;f<frames;f++) {
    const transforms=gltf.nodes.map(n=>({translation:n.translation,rotation:n.rotation,scale:n.scale}))
    for(const ch of channels) {
      if(ch.path==='translation' && gltf.nodes[ch.node].name==='bone_Main') continue
      transforms[ch.node][ch.path]=sample(f*duration/(frames-1),ch.times,ch.values,ch.width,ch.path==='rotation',ch.step)
    }
    const world=[]
    function matrix(i) {
      if(i<0) return identity
      if(world[i]) return world[i]
      const n=transforms[i]
      return world[i]=mul(matrix(parents[i]),trs(n.translation,n.rotation,n.scale))
    }
    const start=f*length
    bones.forEach((node,i)=>packed.set(mul(matrix(node),inverseMatrices[i]),start+i*16))
    packed.set(hand<0 ? [.15,1.3,-.4,1] : matrix(hand).slice(12,16),start+bones.length*16)
    if(f>0&&!changed) changed=packed.subarray(start,start+length-4).some((v,i)=>Math.abs(v-packed[i])>.002)
  }
  if(!changed || packed.some(x=>!Number.isFinite(x))) fail('Clip did not produce a finite moving skin: '+clip.name)
  const file=key+'.bin'
  files.set(file,new Uint8Array(packed.buffer))
  metadata[key]={file,frames,duration,source:clip.name}
}
for(const key of ['idle','walk','prepare','release','channel']) if(!metadata[key]) fail('Missing required clip '+key)
// Refuse ambiguous or partially exported inputs before publishing any bundle.
fs.mkdirSync(out,{recursive:true})
fs.writeFileSync(path.join(out,'mesh.bin'),new Uint8Array(new Float32Array(vertices).buffer))
fs.writeFileSync(path.join(out,'indices.bin'),new Uint8Array(new Uint32Array(indices).buffer))
for(const [file,data] of files) fs.writeFileSync(path.join(out,file),data)
const imageNames=textures.map((image,i)=>{
  const filename='atlas-'+i+path.extname(image).toLowerCase()
  fs.copyFileSync(image,path.join(out,filename),fs.constants.COPYFILE_EXCL)
  return filename
})
const manifest={version:1,source:gltf.asset.generator,assetId,parts,textures:imageNames,joints:bones.length,
  vertexCount:vertices.length/16,scale:2.04/positionSpan,floor:bounds[0],clips:metadata,
  ...(equipment.length?{equipment:equipment.map(entry=>({...entry,paletteIndex:paletteSet.get(entry.joint)}))}:{})}
fs.writeFileSync(path.join(out,'avatar.json'),JSON.stringify(manifest,null,2)+'\n')
console.log(assetId, 'vertices',manifest.vertexCount,'triangles',indices.length/3,'active joints',bones.length)
Object.entries(metadata).forEach(([key,clip])=>console.log(key,clip.source,clip.frames+' frames',clip.duration.toFixed(3)+'s'))
