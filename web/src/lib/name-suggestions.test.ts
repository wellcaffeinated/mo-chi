import { describe, expect, it } from 'vitest'
import { matchingNames } from './name-suggestions.ts'

describe('matchingNames', () => {
  const known = ['Maya', 'Sam', 'Mayumi', 'Tom']

  it('matches case-insensitively and skips chosen names', () => {
    expect(matchingNames({ query: 'MAY', known, chosen: ['mayumi'] })).toEqual(['Maya'])
  })

  it('offers every known name for an empty query, to browse', () => {
    const many = Array.from({ length: 20 }, (_, index) => `Person ${index}`)
    expect(matchingNames({ query: ' ', known: many, chosen: [] })).toEqual(many)
  })
})
