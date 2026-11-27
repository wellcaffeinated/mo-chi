import { describe, expect, it } from 'vitest'
import { assertPartialDate, isOrderedSpan, parsePartialDate } from './dates.ts'

describe('parsePartialDate', () => {
  it('reads each precision', () => {
    expect(parsePartialDate('2019')?.precision).toBe('year')
    expect(parsePartialDate('2019-03')?.precision).toBe('month')
    expect(parsePartialDate('2019-03-14')).toEqual({
      year: 2019,
      month: 3,
      day: 14,
      precision: 'day',
    })
  })

  it('rejects impossible dates and other formats', () => {
    for (const value of ['2019-13', '2019-02-30', '19-03-14', '2019/03/14', '2019-3-4', '']) {
      expect(parsePartialDate(value)).toBeNull()
    }
  })

  it('accepts a leap day', () => {
    expect(parsePartialDate('2024-02-29')).not.toBeNull()
  })
})

describe('assertPartialDate', () => {
  it('explains the format', () => {
    expect(() => assertPartialDate('March 2019', 'date')).toThrow(/YYYY, YYYY-MM or YYYY-MM-DD/)
  })
})

describe('isOrderedSpan', () => {
  it('compares at the coarser precision', () => {
    expect(isOrderedSpan('2019-03-14', '2019-03')).toBe(true)
    expect(isOrderedSpan('2019-03-14', '2019-03-20')).toBe(true)
    expect(isOrderedSpan('2019-03-14', '2019-02')).toBe(false)
  })
})
