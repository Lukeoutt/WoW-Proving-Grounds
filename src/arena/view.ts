import { actors, Mesh, scenery, type AvatarModel, type Effect } from './mesh'
import { radius, type World } from './world'
import { fragment, grainPixels, vertex } from './shaders'
import { gpuAvatar, hasAvatar } from './exportedAvatar'

export function camera(w: World, width: number, height: number, preview = false) {
  const s = Math.sin(w.yaw), c = Math.cos(w.yaw)
  const u = Math.sin(w.pitch), v = Math.cos(w.pitch)
  const focus = preview ? 1.08 : 1.25 + w.y * .35
  const focal = preview ? Math.min(height * .88, width * .61) : Math.min(height, width * 1.06)
  const centerX = width * (preview && width >= 850 ? .295 : .5)
  const centerY = height * (preview ? .536 : .56)
  const project = (y: number, x = 0, z = 0) => {
    const dx = x - w.x, dz = z - w.z
    const forward = dx*s+dz*c
    const depth = w.zoom+forward*v-(y-focus)*u
    const scale = focal/Math.max(.1,depth)
    return { x: centerX+(dx*c-dz*s)*scale, y: centerY-(forward*u+(y-focus)*v)*scale, scale, depth, forward }
  }

  // Ray against the dummy's upright picking cylinder, including its caps.
  function picks(x: number, y: number) {
    const right = (x-centerX)/focal, up = (centerY-y)/focal
    const ox = w.x-w.zoom*v*s, oz = w.z-w.zoom*v*c, oy = focus+w.zoom*u
    const dx = right*c+(v+up*u)*s, dz = -right*s+(v+up*u)*c, dy = up*v-u
    const a = dx*dx+dz*dz, b = ox*dx+oz*dz
    const disc = b*b-a*(ox*ox+oz*oz-1)
    if (disc<0 || a===0) return false
    if (Math.abs(dy) < 1e-8) return oy >= 0 && oy <= 3 && -b+Math.sqrt(disc) >= 0
    const t1 = -oy/dy, t2 = (3-oy)/dy
    return Math.max(0,(-b-Math.sqrt(disc))/a,Math.min(t1,t2)) <= Math.min((-b+Math.sqrt(disc))/a,Math.max(t1,t2))
  }
  return { s,c,u,v,focus,focal,centerX,centerY,project,picks }
}

export function renderer(canvas: HTMLCanvasElement, avatar?: AvatarModel, invalidate: () => void = () => {}) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'low-power' })
  if (!context) return null
  const gl: WebGL2RenderingContext = context
  const program = gl.createProgram()!
  function compile(type: number, source: string) {
    const shader = gl!.createShader(type)!
    gl!.shaderSource(shader, source)
    gl!.compileShader(shader)
    if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) throw new Error(gl!.getShaderInfoLog(shader) ?? 'Shader failed')
    gl!.attachShader(program, shader)
    gl!.deleteShader(shader)
  }
  try {
    compile(gl.VERTEX_SHADER, vertex)
    compile(gl.FRAGMENT_SHADER, fragment)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Link failed')
  } catch (error) {
    gl.deleteProgram(program)
    console.error('Unable to initialize the arena renderer', error)
    return null
  }
  gl.useProgram(program)
  const eye = gl.getUniformLocation(program, 'eye')
  const basis = gl.getUniformLocation(program, 'basis')
  const lens = gl.getUniformLocation(program, 'lens')
  const layer = gl.getUniformLocation(program, 'layer')
  gl.uniform1f(gl.getUniformLocation(program, 'arenaRadius'), radius)
  const grain = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, grain)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,grainPixels())
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.enable(gl.DEPTH_TEST)

  function upload(mesh: Mesh, dynamic: boolean) {
    const buffer = gl!.createBuffer()
    gl!.bindBuffer(gl!.ARRAY_BUFFER,buffer)
    if (dynamic) gl!.bufferData(gl!.ARRAY_BUFFER,mesh.data.byteLength,gl!.DYNAMIC_DRAW)
    else gl!.bufferData(gl!.ARRAY_BUFFER,mesh.data.subarray(0,mesh.length),gl!.STATIC_DRAW)
    return buffer
  }
  const stage = scenery(), player = new Mesh()
  const fixed = upload(stage,false), moving = upload(player,true)
  const stageSize = stage.length
  gl.enableVertexAttribArray(0)
  gl.enableVertexAttribArray(1)
  let activeAvatar = avatar
  let wantedAsset = avatar?.asset
  let imported = wantedAsset && hasAvatar(wantedAsset) ? gpuAvatar(gl,wantedAsset,invalidate) : undefined
  let disposed = false
  const initial = imported
  const initialReady = initial?.ready.then(loaded => {
    const fallback=avatar?.fallbackAsset
    if(loaded || disposed || imported!==initial || pending || !fallback || fallback===wantedAsset) return loaded
    return setAvatar({...avatar, asset:fallback})
  })
  let pending: ReturnType<typeof gpuAvatar> | undefined
  async function setAvatar(next?: AvatarModel) {
    pending?.dispose()
    pending=undefined
    if (next?.asset === wantedAsset) return imported ? imported.ready : !next?.asset
    const asset = next?.asset
    if (!asset) {
      wantedAsset=undefined
      imported?.dispose()
      imported=undefined
      activeAvatar=next
      invalidate()
      return true
    }
    if (!hasAvatar(asset)) return false
    const staged=gpuAvatar(gl,asset,()=>{})
    pending=staged
    const loaded=await staged.ready
    if (pending!==staged) return false
    pending=undefined
    if (!loaded) { staged.dispose(); return false }
    imported?.dispose()
    imported=staged
    wantedAsset=asset
    activeAvatar=next
    invalidate()
    return true
  }

  function drawMesh(buffer: WebGLBuffer, length: number, dynamic = false) {
    gl!.uniform1i(layer, dynamic ? 2 : 1)
    gl!.bindBuffer(gl!.ARRAY_BUFFER,buffer)
    if (dynamic) gl!.bufferSubData(gl!.ARRAY_BUFFER,0,player.data,0,length)
    gl!.vertexAttribPointer(0,3,gl!.FLOAT,false,24,0)
    gl!.vertexAttribPointer(1,3,gl!.FLOAT,false,24,12)
    gl!.drawArrays(gl!.TRIANGLES,0,length/6)
  }
  return {
    get animated() { return imported?.active ?? false },
    ready: initialReady,
    setAvatar,
    draw(w: World, width: number, height: number, effect?: Effect, preview = false) {
      const cam = camera(w,width,height,preview)
      gl.useProgram(program)
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform4f(eye,w.x,cam.focus,w.z,w.zoom)
      gl.uniform4f(basis,cam.s,cam.c,cam.u,cam.v)
      gl.uniform4f(lens,2*cam.focal/width,2*cam.focal/height,2*cam.centerX/width-1,1-2*cam.centerY/height)
      imported?.updatePose?.(w,effect,performance.now()/1000)
      actors(player,w,effect,preview,activeAvatar,imported?.hand?.())
      drawMesh(fixed,stageSize)
      drawMesh(moving,player.length,true)
      gl.uniform1i(layer,0)
      gl.drawArrays(gl.TRIANGLES,0,3)
      imported?.draw?.(w,cam,width,height,effect)
      canvas.dataset.avatar = imported?.active ? wantedAsset : 'procedural'
      return cam
    },
    dispose() {
      disposed=true
      imported?.dispose()
      pending?.dispose()
      pending=undefined
      gl.deleteTexture(grain)
      gl.deleteProgram(program)
      gl.deleteBuffer(fixed)
      gl.deleteBuffer(moving)
    },
  }
}
