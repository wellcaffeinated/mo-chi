import { describe, expect, it } from 'vitest'
import { dayFrom, whenInWords } from './when-words.ts'

const TODAY = new Date(2026, 10, 29)

describe('whenInWords', () => {
  it('says today and yesterday', () => {
    expect(whenInWords('2026-11-29', TODAY)).toBe('today')
    expect(whenInWords('2026-11-28', TODAY)).toBe('yesterday')
  })

  it('gives the weekday and day for other days, with the year when it is not this year', () => {
    expect(whenInWords('2026-02-14', TODAY)).toBe('Saturday 14 Feb')
    expect(whenInWords('2025-02-14', TODAY)).toBe('Friday 14 Feb 2025')
  })

  it('names a month or a year alone', () => {
    expect(whenInWords('2019-03', TODAY)).toBe('March 2019')
    expect(whenInWords('2019', TODAY)).toBe('2019')
    expect(whenInWords('2026-11', TODAY)).toBe('November 2026')
  })

  it('leaves something that is not a date as it is', () => {
    expect(whenInWords('soon', TODAY)).toBe('soon')
  })
})

describe('dayFrom', () => {
  it('counts across month and year ends', () => {
    expect(dayFrom(new Date(2026, 0, 1), -1)).toBe('2025-12-31')
    expect(dayFrom(new Date(2026, 1, 28), 1)).toBe('2026-03-01')
    expect(dayFrom(TODAY, 0)).toBe('2026-11-29')
  })
})
