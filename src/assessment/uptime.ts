export function uptime(elapsed: number, casting: number, occupied: number) {
  if (casting < 0 || casting > occupied || occupied > elapsed) throw new RangeError('Invalid time intervals')
  return {
    castPercent: elapsed ? Math.round(100 * casting / elapsed) : 0,
    occupiedPercent: elapsed ? Math.round(100 * occupied / elapsed) : 0,
    unlockedMs: elapsed - occupied,
  }
}
