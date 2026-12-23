import { bearing, footstepYards, gravity, inReach, interval, jumpVelocity, stridePerYard, type World } from './world'
import type { Effect } from './mesh'
import type { Point } from './geometry'
import type { camera } from './view'

declare const __LOCAL_WHITEMANE_ASSET__: string
declare const __LOCAL_TRUEFAITH_ASSET__: string

export type Clip = { file: string, frames: number, duration: number, source: string }
type Manifest = {
  version: number, assetId: string, vertexCount: number, joints: number, scale: number, floor: number,
  parts: { texture: number, offset: number, count: number }[], textures: string[],
  clips: Record<string, Clip>,
}
type Model = { info: Manifest, vertices: Float32Array, indices: Uint32Array,
  frames: Record<string, Float32Array>, images: ImageBitmap[] }

export function privateModelPath(...parts: string[]) {
  if (!import.meta.env.DEV || !parts.every(part=>/^[a-z0-9][a-z0-9._-]*$/i.test(part))) return
  return import.meta.env.BASE_URL + '.local-models/' + parts.join('/')
}
export const hasAvatar = (id: string) => !!privateModelPath(id, 'avatar.json')
export const whitemaneAsset = __LOCAL_WHITEMANE_ASSET__
export const truefaithAsset = __LOCAL_TRUEFAITH_ASSET__
export const approvedPriestAsset = whitemaneAsset || truefaithAsset
const cache = new Map<string, Promise<Model>>()

async function load(id: string): Promise<Model> {
  const get = async (name: string) => {
    const url = privateModelPath(id, name)
    if (!url) throw new Error('Missing avatar resource ' + name)
    const response = await fetch(url)
    if (!response.ok) throw new Error('Could not read avatar resource ' + name)
    return response
  }
  const info: Manifest = await (await get('avatar.json')).json()
  if (info.version !== 1 || info.assetId !== id || !Number.isInteger(info.joints) ||
    info.joints < 1 || info.joints > 512 || !info.clips.idle || !info.textures.length) throw new Error('Unsupported avatar bundle')
  const [vertexBytes, indexBytes, frames] = await Promise.all([
    get('mesh.bin').then(r=>r.arrayBuffer()), get('indices.bin').then(r=>r.arrayBuffer()),
    Promise.all(Object.entries(info.clips).map(async ([key, clip]) => {
      const data = new Float32Array(await (await get(clip.file)).arrayBuffer())
      if (data.length !== (info.joints*16+4)*clip.frames) throw new Error('Truncated animation ' + key)
      return [key,data] as const
    })),
  ])
  const vertices = new Float32Array(vertexBytes)
  const indices = new Uint32Array(indexBytes)
  if (vertices.length !== info.vertexCount*16 || indices.some(i=>i>=info.vertexCount) ||
    info.parts.some(p=>p.texture<0 || p.texture>=info.textures.length || p.offset<0 ||
      p.count % 3 !== 0 || p.offset+p.count>indices.length)) throw new Error('Invalid avatar mesh')
  const images = await Promise.all(info.textures.map(async name=>createImageBitmap(await (await get(name)).blob())))
  return {info, vertices, indices, frames:Object.fromEntries(frames), images}
}

export function poseFrames(clip: Clip, seconds: number, loop: boolean) {
  const time = loop ? ((seconds % clip.duration) + clip.duration) % clip.duration :
    Math.max(0,Math.min(seconds,clip.duration))
  const frame=time/clip.duration*(clip.frames-1)
  const start=Math.floor(frame)
  return { start, end:Math.min(clip.frames-1,start+1), blend:frame-start }
}

export function avatarMotion(w: World, effect: Effect | undefined, time: number, landedFor = Infinity) {
  if (effect && effect.elapsed<effect.duration) {
    return {clip:effect.slot===4?'channel':'prepare', seconds:effect.elapsed, loop:true}
  }
  if (effect) return {clip:'release', seconds:effect.elapsed-effect.duration, loop:false}
  if (w.y>0 || w.vertical>0) {
    const airborne=(jumpVelocity-w.vertical)/gravity
    return airborne<.095 ? {clip:'launch',seconds:airborne*3,loop:false} :
      {clip:'jump',seconds:(airborne-.095)*1.4,loop:false}
  }
  if (landedFor<.22) return {clip:'land',seconds:landedFor*2.7,loop:false}
  const sinceHit=interval-w.cooldown
  if (w.hits && sinceHit<.46) return {clip:w.lastHitWand?'shoot':'melee', seconds:sinceHit*2, loop:false}
  if (w.walking) {
    const direction=w.direction-w.heading
    const forward=Math.cos(direction)
    const side=Math.sin(direction)
    const clip=forward<-.55?'back':forward>.55?'run':side>0?'right':'left'
    // One source cycle is two steps. Measure progress in simulated yards,
    // then use each clip's own duration when choosing the sampled frames.
    return {clip,seconds:0,cycles:w.stride/(stridePerYard*footstepYards*2),loop:true}
  }
  return {clip:'idle',seconds:time,loop:true}
}

const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in vec4 joints;
layout(location=4) in vec4 weights;
uniform highp sampler2D palette;
uniform vec4 eye, basis, lens, origin;
uniform vec2 scaleFloor;
out vec2 atlasUV;
out vec3 litNormal;
out float depth;
mat4 bone(int row) {
  return mat4(texelFetch(palette,ivec2(0,row),0),texelFetch(palette,ivec2(1,row),0),
    texelFetch(palette,ivec2(2,row),0),texelFetch(palette,ivec2(3,row),0));
}
vec3 turn(vec3 p) {
  float s=sin(origin.w), c=cos(origin.w);
  return vec3(p.z*c+p.x*s,p.y,p.x*c-p.z*s);
}
void main() {
  mat4 skin=weights.x*bone(int(joints.x))+weights.y*bone(int(joints.y))+
    weights.z*bone(int(joints.z))+weights.w*bone(int(joints.w));
  vec3 p=(skin*vec4(position,1.)).xyz;
  p.y-=scaleFloor.y;
  vec3 q=turn(p)*scaleFloor.x+origin.xyz-eye.xyz;
  float f=dot(q.xz,basis.xy);
  depth=eye.w+f*basis.w-q.y*basis.z;
  vec2 xy=vec2(q.x*basis.y-q.z*basis.x,q.y*basis.w+f*basis.z);
  gl_Position=vec4(xy*lens.xy+depth*lens.zw,depth*1.001-.2,depth);
  litNormal=turn(mat3(skin)*normal);
  atlasUV=uv;
}`
const fragment = `#version 300 es
precision highp float;
uniform sampler2D atlas;
in vec2 atlasUV;
in vec3 litNormal;
in float depth;
out vec4 pixel;
void main() {
  vec4 tex=texture(atlas,atlasUV);
  if (tex.a<.33) discard;
  float glow=clamp(dot(normalize(litNormal),normalize(vec3(.36,.71,-.62))),0.,1.);
  vec3 color=tex.rgb*(vec3(.69,.64,.76)+vec3(.42,.39,.42)*glow);
  pixel=vec4(mix(color,vec3(.67,.43,.72),smoothstep(17.,86.,depth)*.75),1.);
}`

type Camera = ReturnType<typeof camera>
export function gpuAvatar(gl: WebGL2RenderingContext, asset: string, invalidate: () => void) {
  const data = cache.get(asset) ?? load(asset)
  cache.set(asset,data)
  let disposed = false
  let gpu: ReturnType<typeof setup> | undefined
  const ready = data.then(model=>{
    if (disposed) return false
    gpu=setup(model)
    invalidate()
    return true
  }).catch(error=>{
    if (!disposed) console.warn('Local avatar unavailable:', asset, error)
    cache.delete(asset)
    return false
  })

  function setup(model: Model) {
    const {info,vertices,indices,frames,images}=model
    const program=gl.createProgram()!
    for (const [kind,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const) {
      const shader=gl.createShader(kind)!
      gl.shaderSource(shader,src)
      gl.compileShader(shader)
      const compiled=gl.getShaderParameter(shader,gl.COMPILE_STATUS)
      if (!compiled) {
        const error=gl.getShaderInfoLog(shader)
        gl.deleteShader(shader)
        gl.deleteProgram(program)
        throw new Error(error ?? 'Avatar shader did not compile')
      }
      gl.attachShader(program,shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
      const error=gl.getProgramInfoLog(program)
      gl.deleteProgram(program)
      throw new Error(error ?? 'Avatar shader did not link')
    }
    const vao=gl.createVertexArray()!, vbo=gl.createBuffer()!, ibo=gl.createBuffer()!
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
    for (const [i,n,offset] of [[0,3,0],[1,3,3],[2,2,6],[3,4,8],[4,4,12]]) {
      gl.enableVertexAttribArray(i!)
      gl.vertexAttribPointer(i!,n!,gl.FLOAT,false,64,offset!*4)
    }
    gl.bindVertexArray(null)
    gl.activeTexture(gl.TEXTURE2)
    const textures=images.map(image=>{
      const tex=gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D,tex)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
      gl.generateMipmap(gl.TEXTURE_2D)
      return tex
    })
    const palette=gl.createTexture()!
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D,palette)
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,4,info.joints)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
    gl.activeTexture(gl.TEXTURE0)
    const paletteData=new Float32Array(info.joints*16)
    const batches: Manifest['parts'] = []
    for (const part of info.parts) {
      const previous=batches.at(-1)
      if (previous && previous.texture===part.texture && previous.offset+previous.count===part.offset) previous.count+=part.count
      else batches.push({...part})
    }
    const uniforms=Object.fromEntries(['eye','basis','lens','origin','scaleFloor','palette','atlas'].map(name=>[name,gl.getUniformLocation(program,name)]))
    let point: Point = [-.4,1.35,.3]
    let wasAirborne=false, landedAt=-Infinity, previousClip='', changedAt=0
    const previousPose=new Float32Array(paletteData.length+4)
    const pose=new Float32Array(previousPose.length)
    function updatePose(w: World, effect: Effect | undefined, time: number) {
      const airborne=w.y>0 || w.vertical>0
      if (wasAirborne && !airborne) landedAt=time
      wasAirborne=airborne
      const motion=avatarMotion(w,effect,time,time-landedAt)
      const clip=info.clips[motion.clip]?motion.clip:
        (motion.clip==='launch' && info.clips.jump ? 'jump' : 'idle')
      const animation=info.clips[clip]!
      const sequence=frames[clip]!
      const seconds=motion.cycles===undefined?motion.seconds:motion.cycles*animation.duration
      const {start,end,blend}=poseFrames(animation,seconds,motion.loop)
      const stride=paletteData.length+4
      const a=start*stride,b=end*stride
      if(previousClip!==clip) {
        previousPose.set(pose)
        changedAt=previousClip?time:time-1
        previousClip=clip
      }
      const crossfade=Math.min(1,(time-changedAt)/.11)
      for(let i=0;i<stride;i++) {
        const sampled=sequence[a+i]!*(1-blend)+sequence[b+i]!*blend
        pose[i]=previousPose[i]!*(1-crossfade)+sampled*crossfade
      }
      paletteData.set(pose.subarray(0,paletteData.length))
      point=[pose[stride-2]!*info.scale,(pose[stride-3]!-info.floor)*info.scale+w.y,pose[stride-4]!*info.scale+.06]
    }
    function draw(w: World, cam: Camera, width: number, height: number, effect?: Effect) {
      const yaw=effect || (w.armed && !w.wand && inReach(w)) ? bearing(w) : w.heading
      gl.useProgram(program)
      gl.bindVertexArray(vao)
      gl.uniform4f(uniforms.eye!,w.x,cam.focus,w.z,w.zoom)
      gl.uniform4f(uniforms.basis!,cam.s,cam.c,cam.u,cam.v)
      gl.uniform4f(uniforms.lens!,2*cam.focal/width,2*cam.focal/height,2*cam.centerX/width-1,1-2*cam.centerY/height)
      gl.uniform4f(uniforms.origin!,w.x,w.y,w.z,yaw)
      gl.uniform2f(uniforms.scaleFloor!,info.scale,info.floor)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D,palette)
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,4,info.joints,gl.RGBA,gl.FLOAT,paletteData)
      gl.uniform1i(uniforms.palette!,1)
      gl.activeTexture(gl.TEXTURE2)
      gl.uniform1i(uniforms.atlas!,2)
      for (const part of batches) {
        gl.bindTexture(gl.TEXTURE_2D,textures[part.texture]!)
        gl.drawElements(gl.TRIANGLES,part.count,gl.UNSIGNED_INT,part.offset*4)
      }
      gl.bindVertexArray(null)
      gl.activeTexture(gl.TEXTURE0)
    }
    return {updatePose, draw, hand:()=>point, dispose() {
      for(const tex of [...textures,palette]) gl.deleteTexture(tex)
      gl.deleteVertexArray(vao)
      gl.deleteBuffer(vbo)
      gl.deleteBuffer(ibo)
      gl.deleteProgram(program)
    }}
  }
  return { ready, get active() { return !!gpu }, get draw() { return gpu?.draw },
    get updatePose() { return gpu?.updatePose }, get hand() { return gpu?.hand },
    dispose() { disposed=true; gpu?.dispose() } }
}
