import { Mesh, tau } from './geometry'
import { radius } from './world'

const slate = 0x484568, brass = 0xc38d54, light = 0xffe298, indigo = 0x39205f

// Towers and banners face inward. All perimeter detail stays outside the
// walkable disk and is baked into a single immutable WebGL buffer.
function turret(m: Mesh, x: number, base: number, z: number, h: number, r: number) {
  m.box(x,base+h/2,z,2*r,h,2*r,0x393758)
  m.box(x,base+h-.42,z,2.3*r,.7,2.3*r,slate)
  m.box(x,base+h,z,2.45*r,.23,2.45*r,brass)
  for (const side of [-1,1]) {
    m.box(x+side*r*.5,base+h-2.2,z-r,.23*r,1.55,.08,0xffb453)
    m.box(x+r,base+h-2.2,z+side*r*.5,.08,1.55,.23*r,0xffde78)
  }
  m.cone(x,base+h,z,1.93*r,3.6*r,0x2f2355,8)
  m.cone(x,base+h+1.1*r,z,1.48*r,3.6*r,0x473273,8)
  m.cone(x,base+h+4.15*r,z,.27*r,1.46*r,brass,6)
  m.crystal(x,base+h+5.5*r,z,.11*r,.48*r,light)
}

function banner(m: Mesh, x: number, y: number, z: number) {
  m.box(x,y,z,3.5,.14,.17,brass)
  m.box(x,y-2.32,z,2.75,4.5,.12,indigo)
  m.tri(m.point(x-1.375,y-4.56,z),m.point(x+1.375,y-4.56,z),m.point(x,y-5.96,z),indigo,.94)
  for (const side of [-1,1]) {
    m.box(x+side*1.25,y-2.32,z-.08,.07,4.5,.07,brass)
    m.box(x+side*.62,y-5.1,z-.1,.07,1.82,.04,brass,0,-side*.8)
    m.crystal(x+side*1.86,y,z,.21,.42,light)
  }
  m.box(x,y-2.42,z-.11,1.25,1.25,.1,brass,0,.785)
  m.box(x,y-2.42,z-.2,1,1,.1,indigo,0,.785)
  m.crystal(x,y-2.56,z-.35,.41,1.66,light)
  m.box(x,y-2.42,z-.32,2,.12,.15,light)
}

function battlements(m: Mesh) {
  for (let i=0; i<48; i++) {
    const angle = i*tau/48
    const r = radius+1
    m.at(Math.sin(angle)*r,0,Math.cos(angle)*r,angle)
    m.box(0,.64,0,4.76,1.9,1.8,slate)
    m.box(0,1.68,0,4.75,.25,2.06,0x8d7295)
    for (const x of [-1.1,1.1]) m.box(x,2.17,0,1.24,.86,1.85,0x5e5275)
    if (i % 6 === 0) {
      // Recessed pointed gateway, flanked by stained-glass slit windows.
      m.box(0,4,3,12,10,4,0x564768)
      m.box(0,4,.8,6,7.6,.6,0x241935)
      m.box(0,7,.84,4.24,4.24,.7,0x241935,0,.785)
      for (const side of [-1,1]) {
        turret(m,side*6,0,3,11,1.95)
        m.box(side*3.3,4,.22,.55,7,1,0x978092)
        m.box(side*1.67,8.82,.22,.55,5.08,1,0xac8b94,0,side*.785)
        m.box(side*3.3,6.9,.1,.9,.65,1.2,brass)
        m.box(side*1.9,4,.4,.15,5,.18,brass)
      }
      m.crystal(0,9.65,-.56,.54,1.4,0xa8f7ff)
      turret(m,0,6,9,8,3)
    } else if (i%3 === 0) {
      m.box(0,3,0,3.8,7,3.9,slate)
      m.box(0,6.2,0,4.5,.68,4.45,0x827699)
      m.box(0,6.6,0,4.7,.23,4.68,brass)
      m.crystal(0,8.9,0,1.12,3.1,0xbb83ff)
      banner(m,0,6.35,-2.44)
    } else if (i%3 === 1) {
      m.box(0,1.64,-1.35,.87,3.32,.86,0x372d4b)
      m.box(0,3.17,-1.35,1.34,.34,1.34,brass)
      m.cone(0,3.85,-1.35,1,-1.2,0x63404a)
      for (let j=-1;j<=1;j++) {
        m.crystal(j*.42,4.3,-1.35,.51,j?1.1:2.06,0xff7939)
        m.crystal(j*.35,4.15,-1.76,.34,j?.84:1.46,0xffda64)
      }
      m.crystal(0,4.25,-1.99,.3,.95,0xfff9b2)
    } else {
      m.box(0,4,0,.16,8,.16,0x866045)
      m.crystal(0,8,0,.27,.81,light)
      banner(m,0,7.56,-.22)
    }
  }
}

function horizon(m: Mesh) {
  for (let i=0; i<90; i++) {
    const a = (i+.28)*tau/90
    m.at(0,0,0,a)
    const h = 20 + Math.sin(i*12.47)*9 + Math.sin(i*4.2)*5
    m.cone(0,-7,71+i%5*4,18,h+7,0x48396c,7,6)
    m.cone(4.2,h*.71,71+i%5*4,5.4,h*.3,0xbca2cf,7,1.8)
    const tree = 7+Math.sin(i*13)*3.8
    for (let k=0;k<4;k++) m.cone(0,1+k*tree*.2,40+i%5,tree*(.42-k*.06),tree*.64,
      [0x221e41,0x292853,0x2b345a,0x37456a][k]!)
    if (i%9===4) turret(m,0,0,58,14+i%8,2.8)
  }
}

export function scenery() {
  const m = new Mesh(1500000)
  m.ring(0,0,radius+.6,0x564c68,128)
  // Distance markings in simulated yards. Avoid a uniform debug grid.
  for (const r of [3.65, 10, 20, 30, radius-.42]) {
    m.ring(.007,r-.14,r+.14,0x362944,192)
    m.ring(.009,r-.11,r-.06,0xa27d62,192)
    m.ring(.009,r+.06,r+.11,0xd2a976,192)
  }
  for (let i=0; i<32; i++) {
    m.at(0,0,0,i*tau/32)
    for (const r of [3.65,10,20,30]) {
      const w = r===3.65 ? .13 : .23
      m.box(0,.014,r,w,.008,w*2.8,brass)
      if (i%4) continue
      const point = (x: number, z: number) => m.point(x,.022,r+z)
      const base = point(0,-.49)
      const tip = point(0,r===3.65 ? 1.65 : 1)
      m.tri(point(-.32,.18),base,tip,0xa97149)
      m.tri(point(.32,.18),base,tip,0xffdc90)
    }
  }
  battlements(m)
  horizon(m)
  return m
}
