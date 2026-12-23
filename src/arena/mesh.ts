import { Mesh, tau, type Point } from './geometry'
import { bearing, clamp, inReach, interval, reach, type World } from './world'
import { castHand, priest } from './priestModel'
import { approvedPriestAsset, truefaithAsset } from './exportedAvatar'
export { Mesh } from './geometry'
export { scenery } from './scenery'

export type Effect = { slot: number, elapsed: number, duration: number }
export type AvatarModel = { draw: typeof priest, castHand: typeof castHand, asset?: string, fallbackAsset?: string }
export const avatarModels = {
  priest: { draw: priest, castHand, asset: approvedPriestAsset, fallbackAsset: truefaithAsset },
} satisfies Record<string, AvatarModel>
const gold = 0xffbd56, highlight = 0xffe9aa
const tints = [0xfa5bfb, 0xb2ff58, 0xc896ff, 0xff4e72, 0x92efff]

function dummy(m: Mesh, w: World, recoil: number) {
  const color = inReach(w) ? 0x73ffd1 : 0xff9959
  m.at()
  m.ring(.026,1.12,1.17,0x7c5c58)
  if (w.selected) {
    m.ring(.027,1.05,1.16,color)
    m.ring(.025,reach-.04,reach,color,80)
    for (let i=0;i<8;i++) {
      m.at(0,0,0,i*tau/8)
      m.tri(m.point(-.14,.03,1.32),m.point(.14,.03,1.32),m.point(0,.03,1.07),color)
    }
  }
  m.at(0,0,0,bearing(w))
  m.box(0,.12,0,1.6,.24,.68,0x774335)
  m.box(0,.13,0,.62,.26,1.4,0xab6842)
  m.box(0,1.1,0,.36,2,.36,0x9a5634)
  for (const y of [.4,.5,.6]) m.box(0,y,0,.41,.078,.41,0xd69553)
  const angle = bearing(w)
  m.at(Math.sin(angle)*recoil*.21,0,Math.cos(angle)*recoil*.21,angle)
  m.box(0,1.32,0,2.36,.27,.32,0xcd8248)
  for(const i of [-1,1]){
    m.box(i,1.32,0,.2,.38,.41,gold)
    m.box(i*.77,1.32,0,.08,.33,.38,0x85432e)
  }
  dummyFace(m, recoil)
  m.box(0,1.27,-.187,1.13,1.13,.17,0x582636)
  for(let i=0;i<4;i++) m.box(0,1.27,-.28-i*.043,1.01-i*.235,1.01-i*.235,.065,i%2?0xffe2a4:0xdf4343)
  if(recoil>0) for(let i=0;i<12;i++) {
    const a=tau*i/12, r=1.6-recoil
    m.box(Math.cos(a)*r,1.3+Math.sin(a)*r,-.89,.09*recoil,.4*recoil,.1,i%2?highlight:gold,0,a-1.57)
  }
}

export function dummyFace(m: Mesh, recoil = 0) {
  m.box(0,2.24,0,1.41,.93,.92,recoil>.75 ? 0xfffaac : 0x9bcf42)
  for(const i of [-1,1]){
    m.box(i*.48,2.75,0,.19,.53,.25,0xffe6b0,0,-i*.28)
    m.box(i*.83,2.3,0,.38,.28,.22,0x62b44c,0,i*.45)
    m.box(i*.9,2.35,0,.17,.19,.26,0xadd953,0,i*.45)
    m.box(i*.32,2.38,-.48,.29,.28,.09,0xffffff)
    m.box(i*.36,2.38+i*.045,-.54,.13,.15,.06,0x251730)
    m.box(i*.34,1.85,-.65,.1,.22,.11,0xfff5c6)
    m.box(i*.34,2.56,-.51,.37,.081,.13,0x59843b,0,i*.18)
    m.box(i*.57,2.22,-.47,.12,.08,.05,0x709835)
  }
  m.box(0,2.07,-.61,.99,.32,.44,0xf5ad35)
  for (const i of [-1,1]) m.box(.26*i,2.09,-.84,.1,.095,.04,0x492630)
}

function spellEffect(m: Mesh, w: World, fx: Effect, color: number, avatar: AvatarModel) {
  const time = fx.elapsed
  const release = time-fx.duration
  const channel = fx.slot === 4
  const cast = release < 0
  const range = Math.hypot(w.x,w.z)
  const [handX, handY, handZ] = avatar.castHand(w, clamp(1-release*2.4,0,1))
  m.at(w.x,0,w.z,bearing(w))
  if (cast) {
    m.ring(.036,.82,.878,color,36)
    for(let i=0;i<12;i++){
      const a = time*3+i*tau/12
      m.crystal(.86*Math.cos(a),.08+.22*Math.sin(time*6+i)**2,.86*Math.sin(a),.038,.146,color)
    }
  }
  // The five colors and silhouettes communicate the player's input only.
  // Camera animation never schedules damage or controls the cast lock.
  if (fx.slot === 0) {
    m.at(0,0,0,bearing(w))
    for (const sign of [-1,1]) {
      m.box(sign*.31,1.28+time,-.92,.12,.97,.09,color,0,-sign*.65)
      m.box(sign*.31,1.97+time,-.92,.12,.97,.09,color,0,sign*.65)
    }
    m.crystal(0,1.62+time,-.92,.22,.47,0xffc3ff)
  } else if (fx.slot === 1) {
    m.at()
    for (let i=0;i<20;i++) {
      const a = i*2.4+time*6
      const r = .9+Math.sin(i)*.25
      m.crystal(r*Math.cos(a),.18+(i%5)*.43+time*2,r*Math.sin(a),.1,.195,i%3?color:0x55cc79)
    }
  } else if (fx.slot === 3) {
    m.at(0,0,0,bearing(w))
    for (const sign of [-1,1]) {
      m.box(0,1.7,-.97,.18,2.85,.09,color,0,sign*.81)
      m.box(0,1.7,-1.03,.055,2.85,.045,0xffe0df,0,sign*.81)
    }
  } else if (channel && cast || release >= 0 && release < .24) {
    // Integrate the beam in the caster's local frame so it remains anchored
    // to the hand and the moving viewpoint never changes its path.
    const start = cast ? 0 : clamp((release-.09)/.15,0,1)
    const end = cast ? 1 : clamp(release/.09,0,1)
    const steps = 32
    for (let i=0;i<steps;i++) {
      const p = start+(end-start)*(i+.5)/steps
      const a = p*13+time*11
      const x = handX*(1-p), y = handY*(1-p)+1.72*p, z = handZ+(range-.42-handZ)*p
      const length = (range-.42-handZ)*(end-start)/steps+.045
      m.box(x,y,z,.069,.068,length,0xfff0ff)
      m.box(x+.112*Math.sin(a),y+.112*Math.cos(a),z,.116,.11,length,color)
      m.box(x-.093*Math.sin(a),y-.093*Math.cos(a),z,.064,.061,length,0x9b57ed)
    }
  }
  if (fx.slot === 2 && release >= 0 && release < .11) {
    const p = release/.11
    m.crystal(handX*(1-p),handY*(1-p)+1.72*p,handZ+(range-.42-handZ)*p,.31,.38,color)
  }
  if (release>.066 || (channel && cast)) {
    const t=cast ? time%1 : (release-.066)/.36
    m.at(0,0,0,bearing(w))
    for (let i=0;i<15;i++) {
      const a=i*tau/15+time, r=.42+t*(.62+i%3*.18)
      m.crystal(r*Math.cos(a),1.72+r*Math.sin(a),-.71,.105*(1-t),.25*(1-t),i%3?color:0xfffbce)
    }
  }
}

export function actors(m: Mesh, w: World, fx?: Effect, preview = false, avatar: AvatarModel = avatarModels.priest,
  exportedHand?: Point) {
  m.length = 0
  const elapsed = interval-w.cooldown
  const swing = w.lastHitWand ? 0 : elapsed<.14 ? elapsed/.14 : clamp(1-(elapsed-.14)/.34,0,1)
  const flash = fx ? clamp(1-Math.abs(fx.elapsed-fx.duration-.11)*7,0,1) : 0
  if (!preview) dummy(m,w,Math.max(flash,clamp(1-Math.abs(elapsed-.14)*6,0,1)))
  else {
    m.at()
    m.ring(.03,1.24,1.28,0xe9ac65,80)
    m.ring(.03,1.31,1.34,0x895bda,80)
    for (let i=0;i<14;i++) {
      m.at(0,0,0,i*tau/14)
      m.crystal(0,.1+.06*(i%3),1.31,.048,.095,0xe2beff)
    }
  }
  const magic = fx ? clamp(1-(fx.elapsed-fx.duration)*2.4,0,1) : 0
  const color = tints[fx?.slot ?? 2]!
  if (!exportedHand) avatar.draw(m,w,swing,magic,color)
  if (!preview && w.lastHitWand && elapsed < .2) {
    m.at(w.x,0,w.z,bearing(w))
    const length = Math.max(.4, Math.hypot(w.x,w.z) - .72)
    const t = elapsed / .2
    const y = 1.22 + .48*t + w.y*(1-t)
    m.box(.33*(1-t),y,.34 + length*t,.064,.064,Math.min(length*.32,.7),0xe9c5ff)
    m.crystal(.33*(1-t),y,.34 + length*t,.091,.088,0xfff0ff)
  }
  if (fx) spellEffect(m,w,fx,color,exportedHand ? { ...avatar, castHand: () => exportedHand } : avatar)
}
