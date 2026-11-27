import { describe, expect, it } from 'vitest'
import { dateColumn, yearsAgo } from './moment-dates.ts'

describe('dateColumn', () => {
  it('shows the precision that was recorded', () => {
    expect(dateColumn('2019-03-14')).toEqual({ day: '14', label: 'MAR' })
    expect(dateColumn('2019-03')).toEqual({ day: '', label: 'MAR' })
    expect(dateColumn('2019')).toEqual({ day: '', label: '2019' })
  })
})

describe('yearsAgo', () => {
  const today = new Date(2026, 10, 27)
  it('counts calendar years', () => {
    expect(yearsAgo('2015-06', today)).toBe('11 years ago')
    expect(yearsAgo('2025', today)).toBe('a year ago')
    expect(yearsAgo('2026-01-01', today)).toBe('this year')
  })
})
