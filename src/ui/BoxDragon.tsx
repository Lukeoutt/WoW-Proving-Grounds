// Visual feedback for an input, independent of spell hits and damage.
export function BoxDragon({ presses }: { presses: number }) {
  return (
    <div className="pen" aria-hidden="true">
      <div className="dragon" key={presses}>
        <div className="cube">
          <div className="face">◉&emsp;•<div className="snout">▪&emsp;▪</div></div>
        </div>
        {presses > 0 && <b>BONK!</b>}
      </div>
      <small>DRAGON.JPG</small>
    </div>
  )
}
