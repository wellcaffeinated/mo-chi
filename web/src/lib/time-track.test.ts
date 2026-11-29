import { describe, expect, it } from 'vitest'
import { createTimeTrack, decimalYear, monthMarksBetween } from './time-track.ts'

describe('decimalYear', () => {
  it('puts a year-only date in the middle of the year', () => {
    expect(decimalYear('2019')).toBe(2019.5)
  })

  it('puts a month-only date in the middle of the month', () => {
    expect(decimalYear('2019-01')).toBeCloseTo(2019 + 0.5 / 12)
    expect(decimalYear('2019-12')).toBeCloseTo(2019 + 11.5 / 12)
  })

  it('puts a day in the middle of that day', () => {
    expect(decimalYear('2019-01-01')).toBeCloseTo(2019 + 0.5 / 31 / 12)
    expect(decimalYear('2019-12-31')).toBeLessThan(2020)
  })

  it('keeps days in order across months and years', () => {
    const dates = ['2018-12-31', '2019-01-01', '2019-02-28', '2019-03-01', '2019-12-31']
    const years = dates.map(decimalYear)
    expect(years).toEqual(years.toSorted((a, b) => a - b))
  })

  it('refuses something that is not a date', () => {
    expect(() => decimalYear('soon')).toThrow('Not a date')
  })
})

describe('createTimeTrack', () => {
  const track = createTimeTrack({
    firstYear: 2020,
    today: 2022.25,
    yearWidth: 900,
    leadIn: 170,
    stillToCome: 360,
  })

  it('gives every year the same width', () => {
    expect(track.xOf(2021) - track.xOf(2020)).toBe(900)
    expect(track.yearAt(track.xOf(2021.3))).toBeCloseTo(2021.3)
  })

  it('ends with the still-to-come silk after today', () => {
    expect(track.todayX).toBe(170 + 2.25 * 900)
    expect(track.width).toBe(track.todayX + 360)
  })

  it('has a post for every year up to this one', () => {
    expect(track.yearPosts.map((post) => post.year)).toEqual([2020, 2021, 2022])
    expect(track.yearPosts[0]?.x).toBe(170)
  })
})

describe('monthMarksBetween', () => {
  // 2020 to the middle of 2021, 1200 px a year (100 px a month), starting 100 px along.
  const track = createTimeTrack({
    firstYear: 2020,
    today: 2021.5,
    yearWidth: 1200,
    leadIn: 100,
    stillToCome: 300,
  })

  it('puts each month in the middle of its stretch', () => {
    expect(monthMarksBetween(track, { from: 100, to: 400 })).toEqual([
      { key: '2020-01', label: 'Jan', x: 150 },
      { key: '2020-02', label: 'Feb', x: 250 },
      { key: '2020-03', label: 'Mar', x: 350 },
    ])
  })

  it('carries on into the next year', () => {
    const marks = monthMarksBetween(track, { from: 1180, to: 1360 })
    expect(marks.map((mark) => mark.key)).toEqual(['2020-12', '2021-01'])
  })

  it('has none before the first year or after today', () => {
    expect(monthMarksBetween(track, { from: 0, to: 120 })).toEqual([])
    const last = monthMarksBetween(track, { from: 1500, to: 9000 }).at(-1)
    expect(last?.key).toBe('2021-06')
  })
})
