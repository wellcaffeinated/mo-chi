import { describe, expect, it } from 'vitest'
import { suggestionsFromMoments, valenceLookup } from './suggestions.ts'

const moment = (
  id: string,
  extra: Partial<{
    moods: { name: string; valence: number | null }[]
    tags: string[]
    people: string[]
    place: string | null
  }>,
) => ({ id, moods: [], tags: [], people: [], place: null, ...extra })

describe('suggestionsFromMoments', () => {
  const suggestions = suggestionsFromMoments([
    moment('a', {
      moods: [{ name: 'happy', valence: 4 }],
      people: ['Sam'],
      place: 'Park',
      tags: ['x'],
    }),
    moment('b', {
      moods: [
        { name: 'happy', valence: 4 },
        { name: 'odd', valence: null },
      ],
      people: ['Sam', 'Ana'],
    }),
    moment('c', { moods: [{ name: 'sad', valence: -3 }], place: 'Park', tags: ['y', 'x'] }),
  ])

  it('lists names most used first, then alphabetically', () => {
    expect(suggestions.people).toEqual(['Sam', 'Ana'])
    expect(suggestions.tags).toEqual(['x', 'y'])
    expect(suggestions.places).toEqual(['Park'])
    expect(suggestions.moods.map((mood) => mood.name)).toEqual(['happy', 'odd', 'sad'])
  })

  it('keeps each mood valence, including none', () => {
    expect(suggestions.moods.map((mood) => mood.valence)).toEqual([4, null, -3])
  })
})

describe('valenceLookup', () => {
  const valenceOf = valenceLookup([
    { name: 'Happy', valence: 4 },
    { name: 'odd', valence: null },
  ])

  it('ignores case and spaces, and gives null for unknown moods', () => {
    expect(valenceOf(' happy ')).toBe(4)
    expect(valenceOf('odd')).toBeNull()
    expect(valenceOf('wistful')).toBeNull()
  })
})
