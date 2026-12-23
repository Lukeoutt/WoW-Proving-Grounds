export type Decision = {
  selected: string
  expected: string
  elapsedMs: number
}

export function summarize(decisions: readonly Decision[]) {
  const matches = decisions.filter(d => d.selected === d.expected).length
  const totalMs = decisions.reduce((sum, d) => sum + d.elapsedMs, 0)
  return {
    matches,
    attempts: decisions.length,
    meanMs: decisions.length ? Math.round(totalMs / decisions.length) : null,
  }
}
