import { useEffect, useRef } from 'react'
import { dummyFace, Mesh } from '../arena/mesh'

export function DummyPortrait() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    const head = new Mesh(5000)
    dummyFace(head)
    const triangles = []
    for (let i = 0; i < head.length; i += 18) {
      const points = [0, 6, 12].map(offset => {
        const x = head.data[i + offset]!, y = head.data[i + offset + 1]!, z = head.data[i + offset + 2]!
        return { x: 64 + (x*.981 + z*.194)*54, y: 70 - (y-2.24)*66 + z*6, depth: z*.981 - x*.194 }
      })
      const fill = [3, 4, 5].map(offset => Math.min(255, Math.round(head.data[i + offset]! * 270)))
      triangles.push({ points, fill: 'rgb(' + fill.join(',') + ')',
        depth: points.reduce((sum, p) => sum + p.depth, 0) / 3 })
    }
    ctx.clearRect(0, 0, 128, 128)
    for (const { points, fill } of triangles.sort((a,b) => b.depth - a.depth)) {
      ctx.beginPath()
      ctx.moveTo(points[0]!.x,points[0]!.y)
      for (const p of points.slice(1)) ctx.lineTo(p.x,p.y)
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.fill()
    }
  }, [])
  return <div className="portrait-mask dummy-mask">
    <canvas width={128} height={128} role="img" aria-label="Training Dummy model portrait" ref={canvas}/>
  </div>
}
