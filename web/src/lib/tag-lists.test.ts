import { describe, expect, it } from 'vitest'
import type { MomentView, TagWithCount } from './api.ts'
import { orderMoments, rankPeople } from './tag-lists.ts'

const person = (name: string, momentCount: number) => ({ name, momentCount }) as TagWithCount
const moment = (id: string) => ({ id }) as MomentView

describe('rankPeople', () => {
  const people = [person('Ana', 2), person('Maya Chen', 9), person('Bo', 2)]
  it('sorts by moment count, then name', () => {
    expect(rankPeople(people, '').map((entry) => entry.name)).toEqual(['Maya Chen', 'Ana', 'Bo'])
  })
  it('filters by a case-insensitive search', () => {
    expect(rankPeople(people, ' MAY ').map((entry) => entry.name)).toEqual(['Maya Chen'])
  })
  it('does not change the input', () => {
    rankPeople(people, '')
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
