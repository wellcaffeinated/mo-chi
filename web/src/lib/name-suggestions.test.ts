import { describe, expect, it } from 'vitest'
import { matchingNames } from './name-suggestions.ts'

describe('matchingNames', () => {
  const known = ['Maya', 'Sam', 'Mayumi', 'Tom']

  it('matches case-insensitively and skips chosen names', () => {
    expect(matchingNames({ query: 'MAY', known, chosen: ['mayumi'] })).toEqual(['Maya'])
  })

  it('offers the first few names for an empty query', () => {
    expect(matchingNames({ query: ' ', known, chosen: [] })).toEqual(known)
  })
})
