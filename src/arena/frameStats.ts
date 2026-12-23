export function frameSummary(samples: readonly number[]) {
  if (!samples.length) return undefined
  const sorted = [...samples].sort((a,b)=>a-b)
  const percentile = (fraction: number) => sorted[Math.max(0,Math.ceil(fraction*sorted.length)-1)]!
  const mean = sorted.reduce((sum,n)=>sum+n,0)/sorted.length
  return { fps:1000/mean, median:percentile(.5), p95:percentile(.95),
    long:sorted.filter(n=>n>33.33).length, frames:sorted.length }
}
