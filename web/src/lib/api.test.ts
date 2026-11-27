import { describe, expect, it } from 'vitest'
import { momentQueryString } from './api.ts'

describe('momentQueryString', () => {
  it('repeats tag filters and skips undefined values', () => {
    expect(
      momentQueryString({ people: ['Maya', 'Sam'], text: 'gym', mood: undefined, limit: 5 }),
    ).toBe('?people=Maya&people=Sam&text=gym&limit=5')
  })

  it('is empty without filters', () => {
    expect(momentQueryString({})).toBe('')
  })
})
