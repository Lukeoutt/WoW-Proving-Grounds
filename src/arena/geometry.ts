export const tau = Math.PI * 2
export type Point = [number, number, number]

// One interleaved triangle list per layer. Colors are flat-lit per face.
export class Mesh {
  readonly data: Float32Array
  constructor(capacity = 180000) { this.data = new Float32Array(capacity) }
  length = 0
  private origin: Point = [0, 0, 0]
  private sin = 0
  private cos = 1

  at(x = 0, y = 0, z = 0, yaw = 0) {
    this.origin = [x,y,z]
    this.sin = Math.sin(yaw)
    this.cos = Math.cos(yaw)
  }

  point(x: number, y: number, z: number): Point {
    const [a,b,c] = this.origin
    const s = this.sin, k = this.cos
    return [a + x*k + z*s, b + y, c + z*k - x*s]
  }

  tri(a: Point,b: Point,c: Point, color: number, shade = 1) {
    for (const p of [a,b,c]) {
      this.data[this.length++] = p[0]
      this.data[this.length++] = p[1]
      this.data[this.length++] = p[2]
      this.data[this.length++] = ((color >> 16) & 255) * shade / 255
      this.data[this.length++] = ((color >> 8) & 255) * shade / 255
      this.data[this.length++] = (color & 255) * shade / 255
    }
  }

  quad(a: Point,b: Point,c: Point,d: Point,color: number, shade = 1) {
    this.tri(a,b,c,color,shade)
    this.tri(a,c,d,color,shade)
  }

  // Rotate around the local X axis, then around the local Z axis.
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,pitch=0,roll=0) {
    const s=Math.sin(pitch), c=Math.cos(pitch), t=Math.sin(roll), k=Math.cos(roll)
    const p = (i:number,j:number,l:number) => {
      const a=i*w/2, b=(j*h*c-l*d*s)/2
      return this.point(x+a*k-b*t,y+a*t+b*k,z+(j*h*s+l*d*c)/2)
    }
    const a=p(-1,-1,-1), b=p(1,-1,-1), e=p(1,1,-1), f=p(-1,1,-1)
    const g=p(-1,-1,1), j=p(1,-1,1), m=p(1,1,1), n=p(-1,1,1)
    this.quad(a,b,e,f,color,.94)
    this.quad(g,j,m,n,color,.82)
    this.quad(a,f,n,g,color,.68)
    this.quad(b,e,m,j,color,.77)
    this.quad(f,e,m,n,color,1.17)
    this.quad(a,b,j,g,color,.5)
  }

  ring(y:number,inner:number,outer:number,color:number,segments=48) {
    const p = (i:number,r:number) => this.point(Math.sin(i*tau/segments)*r,y,Math.cos(i*tau/segments)*r)
    for (let i=0;i<segments;i++) this.quad(p(i,inner),p(i,outer),p(i+1,outer),p(i+1,inner),color)
  }

  crystal(x:number,y:number,z:number,r:number,h:number,color:number) {
    for (let i=0;i<5;i++) {
      const p=(j:number)=>this.point(x+r*Math.sin(j*tau/5),y,z+r*Math.cos(j*tau/5))
      this.tri(p(i),p(i+1),this.point(x,y+h,z),color,.55+i*.14)
      this.tri(p(i),p(i+1),this.point(x,y-h*.7,z),color,.32+i*.09)
    }
  }

  cone(x: number, y: number, z: number, r: number, h: number, color: number, sides = 7, lean = 0) {
    const p = (i: number) => this.point(x + Math.sin(i*tau/sides)*r, y, z + Math.cos(i*tau/sides)*r)
    const peak = this.point(x + lean, y + h, z)
    for (let i=0; i<sides; i++) this.tri(p(i), p(i+1), peak, color, .8 + .24 * Math.sin(i*tau/sides))
  }
}
