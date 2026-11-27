import { describe, expect, it } from 'vitest'
import { person, tag } from '../../../test/names.ts'
import type { MomentView } from './api.ts'
import { orderMoments, rankByCount, storyPath, storyPathOf } from './name-lists.ts'

const counted = (name: string, momentCount: number) => ({ name, momentCount })
const moment = (id: string) => ({ id }) as MomentView

describe('rankByCount', () => {
  const people = [counted('Ana', 2), counted('Maya Chen', 9), counted('Bo', 2)]
  it('sorts by moment count, then name', () => {
    expect(rankByCount(people, '').map((entry) => entry.name)).toEqual(['Maya Chen', 'Ana', 'Bo'])
  })
  it('filters by a case-insensitive search', () => {
    expect(rankByCount(people, ' MAY ').map((entry) => entry.name)).toEqual(['Maya Chen'])
  })
  it('does not change the input', () => {
    rankByCount(people, '')
    expect(people[0]?.name).toBe('Ana')
  })
})

describe('orderMoments', () => {
  const moments = [moment('a'), moment('b')]
  it('keeps oldest first and reverses for newest', () => {
    expect(orderMoments(moments, 'oldest').map((entry) => entry.id)).toEqual(['a', 'b'])
    expect(orderMoments(moments, 'newest').map((entry) => entry.id)).toEqual(['b', 'a'])
    expect(moments[0]?.id).toBe('a')
  })
})

describe('storyPath', () => {
  it('links a person by slug and a tag by its text', () => {
    expect(storyPathOf({ kind: 'person', item: person('Maya Chen') })).toBe(
      '/stories/person/maya-chen',
    )
    expect(storyPathOf({ kind: 'tag', item: tag('road trip') })).toBe('/stories/tag/road%20trip')
    expect(storyPath('place', 'gym')).toBe('/stories/place/gym')
  })
})
