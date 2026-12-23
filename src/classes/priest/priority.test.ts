import { expect, test } from 'vitest'
import reference from '../../../docs/references/auto-shadow.siml?raw'
import { referenceChoice } from './priority'

test('the four supported priorities remain consecutive in the supplied export', () => {
  expect(reference.replace(/\r\n/g, '\n')).toContain([
    '  cast shadow_word_pain if $swp_refresh',
    '  cast devouring_plague if not dot(devouring_plague).is_active',
    '  cast mind_blast',
    '  cast shadow_word_death',
  ].join('\n'))
  expect(reference).toContain('var ${SWP Refresh} = not dot(shadow_word_pain).is_active')
})

test.each([
  [false, false, false, 'Shadow Word: Pain'],
  [false, false, true, 'Shadow Word: Pain'],
  [false, true, false, 'Shadow Word: Pain'],
  [false, true, true, 'Shadow Word: Pain'],
  [true, false, false, 'Devouring Plague'],
  [true, false, true, 'Devouring Plague'],
  [true, true, true, 'Mind Blast'],
  [true, true, false, 'Shadow Word: Death'],
] as const)('pain %s, plague %s, blast ready %s', (painActive, plagueActive, blastReady, expected) => {
  expect(referenceChoice({ painActive, plagueActive, blastReady })).toBe(expected)
})
