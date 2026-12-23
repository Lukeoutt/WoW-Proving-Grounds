import { Mesh, tau, type Point } from './geometry'
import { bearing, clamp, inReach, type World } from './world'

const cloth = 0x493362
const velvet = 0x302341
const lining = 0x8f6abb
const linen = 0xc2b6d8
const brass = 0xcaa870
const skin = 0xb5877c

// Rows are bottom to top. Faceted cross-sections give the silhouette volume
// at arena distance without requiring textures or another draw call.
type Row = readonly [y: number, width: number, depth: number, z?: number]
function fabric(m: Mesh, x: number, rows: readonly Row[], color: number, facets = 8, fold = 0) {
  const ring = ([y, width, depth, z = 0]: Row) => Array.from({ length: facets }, (_, i) => {
    const angle = (i + .5) * tau / facets
    const pleat = i % 2 ? 1 - fold : 1
    return m.point(x + Math.sin(angle) * width * pleat, y, z + Math.cos(angle) * depth * pleat)
  })
  let lower = ring(rows[0]!)
  for (const row of rows.slice(1)) {
    const upper = ring(row)
    for (let i = 0; i < facets; i++) {
      const next = (i + 1) % facets
      m.quad(lower[i]!, lower[next]!, upper[next]!, upper[i]!, color,
        .82 + .13 * Math.cos((i - 1) * tau / facets) + (i % 2 ? .045 : -.045))
    }
    lower = upper
  }
}

function arm(a: number, side: number, reach: number) {
  const shoulder: Point = [side * .325, 1.47, .014]
  const elbow: Point = [side * .405, shoulder[1] - .315 * Math.cos(a), shoulder[2] + .315 * Math.sin(a)]
  const bend = a + .32 + reach * .42
  const hand: Point = [side * .426, elbow[1] - .259 * Math.cos(bend), elbow[2] + .259 * Math.sin(bend)]
  return { shoulder, elbow, hand }
}

function segment(m: Mesh, from: Point, to: Point, width: number, depth: number, color: number) {
  const [dx, dy, dz] = to.map((p, i) => p - from[i]!) as Point
  const height = Math.hypot(dx, dy, dz)
  const pitch = Math.atan2(dz, Math.hypot(dx, dy))
  const roll = Math.atan2(-dx, dy)
  m.box(from[0] + dx / 2, from[1] + dy / 2, from[2] + dz / 2, width, height, depth, color, pitch, roll)
}

function pose(w: World) {
  const air = clamp(w.y * 2, 0, 1)
  const run = w.motion * (1 - air)
  const gait = Math.sin(w.stride) * run
  return { air, run, gait, lift: w.y + .067 * Math.abs(gait) }
}

export function castHand(w: World, magic: number): Point {
  const { air, gait, lift } = pose(w)
  const { hand } = arm(.13 - gait * .53 + air * .24 + magic * 1.38, -1, magic)
  return [hand[0], hand[1] + lift + .09, hand[2] + .12]
}

function staff(m: Mesh, hand: Point, angle: number, swing: number, magic: number, glow: number) {
  // Rotate the entire staff around the gripping hand.
  const point = (x: number, y: number, z = 0): Point => [
    hand[0] + x, hand[1] + y * Math.cos(angle) - z * Math.sin(angle),
    hand[2] + y * Math.sin(angle) + z * Math.cos(angle),
  ]
  segment(m, point(0,-.72), point(0,1.15), .069, .069, 0x715061)
  segment(m, point(0,-.75), point(0,-.59), .094, .094, brass)
  segment(m, point(0,-.13), point(0,.14), .093, .093, 0x492d46)
  for (const y of [-.15, .15, .94, 1.05]) segment(m, point(0,y), point(0,y+.047), .107, .107, brass)
  for (const side of [-1, 1]) {
    segment(m, point(0,1.03), point(side*.14,1.18), .058, .07, brass)
    segment(m, point(side*.14,1.18), point(side*.18,1.33), .045, .057, brass)
    segment(m, point(side*.18,1.33), point(side*.12,1.46), .033, .045, brass)
  }
  const [x, y, z] = point(0, 1.31)
  fabric(m, x, [[y-.157,.001,.001,z],[y-.105,.108,.108,z],[y,.152,.152,z],
    [y+.1,.108,.108,z],[y+.156,.001,.001,z]], magic ? glow : 0xc391ff, 10)
  m.crystal(x-.03, y+.065, z+.085, .055, .079, 0xf4dcff)
  if (swing > .35) {
    for (let i = 1; i <= 5; i++) {
      const a = angle - i * .115
      m.crystal(hand[0], hand[1] + Math.cos(a)*1.31, hand[2] + Math.sin(a)*1.31,
        .065-i*.008, .077-i*.009, i < 3 ? 0xe9d0ff : 0xae7fe9)
    }
  }
}

export function priest(m: Mesh, w: World, swing: number, magic: number, glow: number) {
  const { air, run, gait, lift } = pose(w)
  const facing = (w.armed && inReach(w)) || magic ? bearing(w) : w.heading
  const forward = Math.cos(w.direction - facing)
  const side = Math.sin(w.direction - facing)
  m.at(w.x, lift, w.z, facing)

  for (const sign of [-1, 1]) {
    const stride = gait * sign
    const bend = -.69 * stride * forward + air * (sign === 1 ? -.68 : .34)
    const x = sign * .143 + side * stride * .13
    const z = -.22 * Math.sin(bend)
    const tuck = air * (sign === 1 ? .19 : .08) + Math.max(0, stride) * .13
    m.box(x,.48+tuck,z,.177,.49,.212,velvet,bend)
    m.box(x,.251+tuck,z*1.61,.16,.27,.195,0x463252,bend*.55)
    m.box(x,.09+tuck,z*2+.07,.18,.16,.317,0x2a2039,bend*.32)
    m.box(x,.135+tuck,z*2+.144,.184,.044,.16,brass,bend*.32)
  }

  const hemY = .245 + run * .21 + air * .24
  const hemZ = -.08 - run * .17 - air * .10
  const hemWidth = .421 + Math.abs(gait) * .047
  const hemDepth = .286 + run * .053
  const hem: Row = [hemY,hemWidth,hemDepth,hemZ]
  const seam: Row = [hemY+.041,hemWidth-.007,hemDepth-.005,hemZ+.005]
  fabric(m,0,[hem,seam],brass,12,.14)
  fabric(m,0,[seam,[.68+air*.09,.351,.231,hemZ*.46],[1.042,.225,.177]],cloth,12,.14)
  fabric(m,0,[[.99,.226,.179],[1.19,.277,.193],[1.44,.343,.212],[1.56,.269,.176]],cloth)
  fabric(m,0,[[1.01,.238,.19],[1.081,.233,.19]],brass)

  // Front and back embroidered panels stay legible at the gameplay camera.
  for (const sign of [-1,1]) {
    const z = (depth: number) => depth * sign
    m.quad(m.point(-.103,1.52,z(.183)),m.point(.103,1.52,z(.183)),
      m.point(.133,1.082,z(.184)),m.point(-.133,1.082,z(.184)),linen,.94)
    const top = z(.192)
    const bottom = z(hemDepth + sign*hemZ + .013)
    for (const [left,right,color] of [[-.17,-.141,brass],[-.141,.141,lining],[.141,.17,brass]] as const) {
      m.quad(m.point(left*.68,1.014,top),m.point(right*.68,1.014,top),
        m.point(right,hemY+.069,bottom),m.point(left,hemY+.069,bottom),color)
    }
    m.box(0,1.326,z(.213),.129,.129,.024,0x6c438f,0,Math.PI/4)
    m.box(0,1.326,z(.226),.057,.057,.015,brass,0,Math.PI/4)
  }

  // A close cowl and a visible face keep the head proportional to the body.
  fabric(m,0,[[1.505,.303,.193],[1.623,.156,.122]],linen)
  fabric(m,0,[[1.59,.103,.09],[1.72,.109,.1]],skin)
  fabric(m,0,[[1.67,.101,.12,.037],[1.74,.142,.144,.034],[1.92,.147,.142,.023],
    [2.005,.091,.097,.012],[2.013,.001,.001,.012]],skin)
  fabric(m,0,[[1.722,.168,.145,-.108],[1.958,.175,.149,-.077],[2.068,.114,.101,-.04],
    [2.095,.001,.001,-.038]],velvet)
  for (const sign of [-1,1]) {
    m.box(sign*.134,1.84,.088,.065,.263,.127,velvet,0,-sign*.22)
    m.box(sign*.12,1.921,.154,.027,.169,.028,brass,0,-sign*.39)
    m.box(sign*.056,1.891,.159,.064,.022,.019,0xe5ccff)
  }
  m.box(0,1.858,.169,.048,.062,.043,0xc7998d,-.12)
  m.box(0,1.78,.154,.098,.016,.014,0x623b4a)
  m.box(0,2.005,.104,.13,.036,.048,brass,0,.01)

  for (const sign of [-1,1]) {
    const cast = sign === -1 ? magic : 0
    const strike = sign === 1 ? swing : 0
    const { shoulder, elbow, hand } = arm(.13 + sign*gait*.53 + air*.24 + cast*1.38 + strike*.79, sign, cast)
    m.box(sign*.28,1.491,-.009,.205,.117,.355,linen,0,-sign*.23)
    segment(m, shoulder, elbow, .17, .203, cloth)
    segment(m, elbow, hand, .195, .215, lining)
    m.box(...hand,.143,.156,.161,skin)
    if (sign === 1) staff(m,hand,.13 + swing*1.63 + gait*.16 + air*.15,swing,magic,glow)
    else if (magic) {
      const [x,y,z] = castHand(w,magic)
      m.crystal(x,y-lift,z,.135*magic,.227*magic,glow)
      m.crystal(x,y-lift,z+.035,.072*magic,.153*magic,0xfff0ff)
    }
  }
}
