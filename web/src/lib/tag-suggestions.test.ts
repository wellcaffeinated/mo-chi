import { describe, expect, it } from 'vitest'
import { matchingTagNames } from './tag-suggestions.ts'

describe('matchingTagNames', () => {
  const known = ['Maya', 'Sam', 'Mayumi', 'Tom']

  it('matches case-insensitively and skips chosen names', () => {
    expect(matchingTagNames({ query: 'MAY', known, chosen: ['mayumi'] })).toEqual(['Maya'])
  })

  it('offers the first few names for an empty query', () => {
    expect(matchingTagNames({ query: ' ', known, chosen: [] })).toEqual(known)
  })
})
