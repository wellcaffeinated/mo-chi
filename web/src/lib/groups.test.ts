import { describe, expect, it } from 'vitest'
import { type Groupable, groupMoments } from './groups.ts'

const moment = (id: string, fields: Partial<Groupable> = {}): Groupable => ({
  id,
  moods: [],
  tags: [],
  people: [],
  place: null,
  ...fields,
})

const MOMENTS = [
  moment('a', { tags: ['family', 'travel'], people: ['Sam'], place: 'Halifax' }),
  moment('b', { tags: ['family'], people: ['Sam', 'Dev'] }),
  moment('c', { tags: ['climbing'], place: 'Joe Rockheads' }),
  moment('d'),
]

describe('groupMoments', () => {
  it('puts the biggest group first and the none group last', () => {
    const groups = groupMoments('tags', MOMENTS)
    expect(groups.map((group) => group.label)).toEqual([
      '#family',
      '#climbing',
      '#travel',
      'no tag',
    ])
    expect(groups.at(-1)?.isNone).toBe(true)
  })

  it('puts a moment in every group it belongs to', () => {
    const groups = groupMoments('people', MOMENTS)
    expect(groups.map((group) => [group.label, group.moments.map((m) => m.id)])).toEqual([
      ['Sam', ['a', 'b']],
      ['Dev', ['b']],
      ['just me', ['c', 'd']],
    ])
  })

  it('groups by mood name', () => {
    const felt = [
      moment('a', { moods: [{ name: 'happy' }, { name: 'tired' }] }),
      moment('b', { moods: [{ name: 'happy' }] }),
      moment('c'),
    ]
    expect(groupMoments('moods', felt).map((group) => [group.label, group.moments.length])).toEqual(
      [
        ['happy', 2],
        ['tired', 1],
        ['no mood', 1],
      ],
    )
  })

  it('groups by the one place', () => {
    const groups = groupMoments('places', MOMENTS)
    expect(groups.map((group) => group.label)).toEqual(['Halifax', 'Joe Rockheads', 'no place'])
  })

  it('has no none group when every moment has one', () => {
    const groups = groupMoments('tags', MOMENTS.slice(0, 3))
    expect(groups.some((group) => group.isNone)).toBe(false)
  })
})
