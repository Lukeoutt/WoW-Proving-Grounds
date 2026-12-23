import { expect, test } from 'vitest'
import { summarize } from './choices'

test('empty runs have no measured time', () => {
  expect(summarize([])).toEqual({ matches: 0, attempts: 0, meanMs: null })
})

test('includes missed choices in elapsed time without assigning a grade', () => {
  expect(summarize([
    { selected: 'A', expected: 'B', elapsedMs: 500 },
    { selected: 'A', expected: 'A', elapsedMs: 300 },
  ])).toEqual({ matches: 1, attempts: 2, meanMs: 400 })
})
