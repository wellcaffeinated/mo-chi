import { describe, expect, it } from 'vitest'
import { momentQueryString } from './api.ts'

describe('momentQueryString', () => {
  it('repeats list filters, keeps one place and skips undefined values', () => {
    expect(
      momentQueryString({
        people: ['Maya', 'Sam'],
        place: 'Gym',
        tags: ['a'],
        text: 'gym',
        moods: undefined,
        limit: 5,
      }),
    ).toBe('?people=Maya&people=Sam&place=Gym&tags=a&text=gym&limit=5')
  })

  it('is empty without filters', () => {
    expect(momentQueryString({})).toBe('')
  })
})
