import { expect, test } from 'vitest'
import candidate from '../../docs/references/candidate-summary.json'
import { fixedEncounter } from './candidate'

test.each([60, 120, 180])('aligns the candidate to a fixed %i seconds', seconds => {
  const profile = { ...candidate, encounter: fixedEncounter(candidate.encounter, seconds) }
  expect(profile.encounter).toEqual({ ...candidate.encounter, duration: seconds, durationVariation: 0 })
  expect(profile.talents).toBe('00530200103-3-50042201251312051')
  expect(candidate.encounter).toMatchObject({ duration: 180, durationVariation: 5 })
})

test('rejects incompatible targets and unsupported durations', () => {
  expect(() => fixedEncounter({ targets: [] }, 60)).toThrow(RangeError)
  expect(() => fixedEncounter({ targets: [1, 2] }, 60)).toThrow(RangeError)
  expect(() => fixedEncounter(candidate.encounter, 175)).toThrow(RangeError)
})
