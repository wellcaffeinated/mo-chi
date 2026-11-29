import { describe, expect, it } from 'vitest'
import type { Groupable } from '../../lib/groups.ts'
import { highlightKinds, highlightMatches, highlightValues, settleHighlight } from './highlight.ts'

const moment = (id: string, fields: Partial<Groupable> = {}): Groupable => ({
  id,
  moods: [],
  tags: [],
  people: [],
  place: null,
  ...fields,
})

const MOMENTS = [
  moment('a', { moods: [{ name: 'sad' }], people: ['Sam'], tags: ['family'] }),
  moment('b', { moods: [{ name: 'happy' }, { name: 'sad' }], people: ['Sam', 'Dev'] }),
  moment('c', { moods: [{ name: 'happy' }], place: 'Halifax' }),
  moment('d'),
]

describe('highlightKinds', () => {
  it("leaves out the shelves' own kind", () => {
    expect(highlightKinds('tags')).toEqual(['moods', 'people', 'places'])
    expect(highlightKinds('people')).toEqual(['moods', 'places', 'tags'])
  })

  it('offers every kind when the case is lowered for "all"', () => {
    expect(highlightKinds('all')).toEqual(['moods', 'people', 'places', 'tags'])
  })
})

describe('highlightValues', () => {
  it('lists the values biggest first, with counts, and no "none" value', () => {
    expect(highlightValues('people', MOMENTS)).toEqual([
      { key: 'Sam', label: 'Sam', count: 2 },
      { key: 'Dev', label: 'Dev', count: 1 },
    ])
    expect(highlightValues('tags', MOMENTS).map((value) => value.label)).toEqual(['#family'])
  })
})

describe('highlightMatches', () => {
  it('finds the mochi with the value', () => {
    expect(highlightMatches({ kind: 'moods', key: 'sad' }, MOMENTS)).toEqual(new Set(['a', 'b']))
    expect(highlightMatches({ kind: 'places', key: 'Halifax' }, MOMENTS)).toEqual(new Set(['c']))
  })

  it('is null when no value is picked', () => {
    expect(highlightMatches({ kind: 'moods', key: null }, MOMENTS)).toBeNull()
  })
})

describe('settleHighlight', () => {
  it('keeps a highlight whose kind is on offer', () => {
    const highlight = { kind: 'people' as const, key: 'Sam' }
    const values = highlightValues('people', MOMENTS)
    expect(settleHighlight(highlight, { kinds: highlightKinds('tags'), values })).toBe(highlight)
  })

  it('starts again, empty, when the shelves take over its kind', () => {
    const values = highlightValues('people', MOMENTS)
    expect(
      settleHighlight({ kind: 'people', key: 'Sam' }, { kinds: highlightKinds('people'), values }),
    ).toEqual({ kind: 'moods', key: null })
  })

  it('lets go of a value that is gone', () => {
    const values = highlightValues('people', MOMENTS)
    expect(
      settleHighlight({ kind: 'people', key: 'Bea' }, { kinds: highlightKinds('tags'), values }),
    ).toEqual({ kind: 'people', key: null })
  })
})
