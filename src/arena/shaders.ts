// The scene, actors and sky share the same camera basis. The sky triangle
// uses the inverse projection so the moon and stars follow the world.
export const vertex = `#version 300 es
precision highp int;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 tint;
uniform vec4 eye;
uniform vec4 basis;
uniform vec4 lens;
uniform int layer;
out vec3 color;
out vec3 world;
out float depth;
void main() {
  if (layer == 0) {
    vec2 corner = vec2(gl_VertexID==1 ? 3. : -1., gl_VertexID==2 ? 3. : -1.);
    vec2 p = (corner-lens.zw)/lens.xy;
    float f = basis.w+p.y*basis.z;
    world = vec3(f*basis.x+p.x*basis.y, p.y*basis.w-basis.z, f*basis.y-p.x*basis.x);
    gl_Position = vec4(corner,.99999,1.);
    color = vec3(0.);
    depth = 0.;
    return;
  }
  world = pos;
  vec3 q = pos-eye.xyz;
  float f = dot(q.xz,basis.xy);
  depth = eye.w + f*basis.w-q.y*basis.z;
  vec2 xy = vec2(q.x*basis.y-q.z*basis.x,q.y*basis.w+f*basis.z);
  gl_Position = vec4(xy*lens.xy+depth*lens.zw,depth*1.001-.2,depth);
  color = tint;
  if (layer == 1 && pos.y > .05) {
    float low = clamp(pos.y*.065,0.,1.);
    color *= mix(vec3(.63,.61,.85),vec3(1.34,1.21,1.16),low);
    if (tint.r>.82 && tint.g>.48) color += vec3(.32,.21,.1);
  }
  if (layer == 2) color *= mix(vec3(.79,.72,.93),vec3(1.16,1.07,1.13),clamp(pos.y/2.,0.,1.));
}`

export const fragment = `#version 300 es
precision highp float;
precision highp int;
in vec3 color;
in vec3 world;
in float depth;
uniform vec4 eye;
uniform sampler2D grain;
uniform int layer;
uniform float arenaRadius;
out vec4 pixel;

float noise(vec2 uv) { return texture(grain,uv/256.).r; }
float sq(vec2 v) { return dot(v,v); }

vec3 sky() {
  vec3 d = normalize(world);
  float h = max(0., d.y);
  vec3 c = mix(vec3(.99,.59,.49),vec3(.49,.29,.68),smoothstep(-.05,.28,h));
  c = mix(c,vec3(.055,.05,.225),smoothstep(.1,.63,h));
  vec2 uv = d.xz/(h+.19);
  float n = noise(uv*3.)*.57+noise(uv*9.)*.27+noise(uv*24.)*.16;
  c += vec3(.27,.13,.22)*smoothstep(.49,.76,n)*(1.-smoothstep(.22,.52,h));
  vec2 cell = d.xy/(1.+abs(d.z))*185.;
  float star = smoothstep(.987,1.,noise(floor(cell)+.5));
  c += star*(1.-smoothstep(.012,.23,length(fract(cell)-.5)))*vec3(1.,.9,.8);
  float moon = length(d-normalize(vec3(-.36,.206,1.)));
  c += vec3(.41,.32,.4)*exp(-moon*6.);
  c = mix(c,vec3(1.,.945,.81),1.-smoothstep(.066,.0675,moon));
  return c;
}

vec3 floorColor(vec2 p) {
  // Offset stone pavers with a bevel, a little mottling, and contact shade.
  vec2 tile = p/vec2(2.34,1.27);
  tile.x += mod(floor(tile.y),2.)*.5;
  vec2 border = min(fract(tile),1.-fract(tile))*vec2(2.34,1.27);
  float edge = min(border.x,border.y);
  float tileNoise = noise(floor(tile)+.5);
  float rough = noise(p*1.6)*.67+noise(p*7.3)*.33;
  vec3 stone = mix(vec3(.28,.236,.382),vec3(.485,.42,.54),.53*tileNoise+.47*rough);
  float aa = clamp(fwidth(edge)*.78,.004,.08);
  stone *= .59+.41*smoothstep(.011-aa,.015+aa,edge);
  stone += .078*(1.-smoothstep(.008,.038,abs(edge-.036)))*smoothstep(.5,.9,fract(tile.y));
  float r = length(p);
  stone *= .72+.28*smoothstep(0.,4.,arenaRadius-r);
  stone += vec3(.09,.032,.115)*exp(-abs(r-3.65)*1.6);
  stone += vec3(.092,.04,.013)*exp(-abs(r-10.));
  return stone;
}

void main(){
  if(layer==0) { pixel=vec4(sky(),1.); return; }
  vec3 c = color;
  if (layer==1) {
    if (depth < eye.w-1. && world.y>.06) discard;
    if (world.y < .05 && world.y >= -.001) {
      if (world.y < .002) c = floorColor(world.xz);
      vec2 p = world.xz - eye.xz;
      float shadow = .82*exp(-sq((p-vec2(.12,.08))*vec2(1.61,2.38)))
        + .38*exp(-sq((p-vec2(.58,.55))*vec2(1.35,1.8)));
      float dummy = .8*exp(-sq(world.xz*vec2(.86,1.23)));
      c *= 1.-min(.84,max(shadow,dummy));
    } else {
      c *= .92+.16*noise((world.xz+world.y*.58)*1.42);
    }
  }
  if (layer==2 && depth<eye.w-.75 && length(world.xz)<1.4 && length(eye.xz)>1.45) {
    // When orbiting through the dummy, keep the player's silhouette visible.
    if (depth<1. || mod(gl_FragCoord.x+gl_FragCoord.y,3.)>0.) discard;
  }
  float haze = smoothstep(17.,86.,depth);
  vec3 mist = mix(vec3(.67,.43,.72),vec3(.94,.60,.61),smoothstep(46.,99.,depth));
  pixel = vec4(mix(c,mist,haze*.88),1.);
}`
// A repeatable single-channel texture keeps the per-fragment noise cheap.
export function grainPixels() {
  let seed = 123
  const data = new Uint8Array(256*256)
  for (let i=0; i<data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    data[i] = seed >>> 24
  }
  return data
}
