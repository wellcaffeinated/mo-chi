import { describe, expect, it } from 'vitest'
import {
  fractionOfYear,
  sameTimeOfYearNear,
  sceneColours,
  seasonLine,
  seasonStepAt,
  winterShare,
} from './seasons.ts'

const TWO_WEEKS = 14 / 365

describe('sameTimeOfYearNear', () => {
  it('skips whole years, keeping the time of year and the direction of the jump', () => {
    const later = sameTimeOfYearNear(1995.25, 2023.5)
    expect(later).toBeCloseTo(2023.25)
    expect(fractionOfYear(later)).toBeCloseTo(0.25)
    expect(sameTimeOfYearNear(2023.5, 1995.25)).toBeCloseTo(1995.5)
  })

  it('leaves a gap under a year alone', () => {
    expect(sameTimeOfYearNear(2020.1, 2020.9)).toBe(2020.1)
    expect(sameTimeOfYearNear(2020.9, 2020.1)).toBe(2020.9)
  })
})

describe('seasonStepAt', () => {
  it('holds one season through its middle, with no change under way', () => {
    expect(seasonStepAt(0.05, { changeYears: TWO_WEEKS })).toEqual({
      from: 'winter',
      to: 'winter',
      amount: 0,
    })
    expect(seasonStepAt(0.3, { changeYears: TWO_WEEKS })).toEqual({
      from: 'spring',
      to: 'spring',
      amount: 0,
    })
    expect(seasonStepAt(0.55, { changeYears: TWO_WEEKS })).toEqual({
      from: 'summer',
      to: 'summer',
      amount: 0,
    })
    expect(seasonStepAt(0.8, { changeYears: TWO_WEEKS })).toEqual({
      from: 'autumn',
      to: 'autumn',
      amount: 0,
    })
    expect(seasonStepAt(0.95, { changeYears: TWO_WEEKS })).toEqual({
      from: 'winter',
      to: 'winter',
      amount: 0,
    })
  })

  it('changes straight to the next season halfway between their peaks', () => {
    const halfway = seasonStepAt(0.17, { changeYears: TWO_WEEKS })
    expect(halfway).toMatchObject({ from: 'winter', to: 'spring' })
    expect(halfway.amount).toBeCloseTo(0.5)
  })

  it('changes from autumn to winter across the end of the year', () => {
    const halfway = seasonStepAt(0.92, { changeYears: TWO_WEEKS })
    expect(halfway).toMatchObject({ from: 'autumn', to: 'winter' })
    expect(halfway.amount).toBeCloseTo(0.5)
  })

  it('changes at once with no change time', () => {
    expect(seasonStepAt(0.169, { changeYears: 0 }).to).toBe('winter')
    expect(seasonStepAt(0.171, { changeYears: 0 }).to).toBe('spring')
  })
})

describe('sceneColours and winterShare', () => {
  it('uses one season plainly, or mixes two during a change', () => {
    expect(sceneColours({ from: 'summer', to: 'summer', amount: 0 }).hill).toBe(
      'var(--season-summer-hill)',
    )
    expect(sceneColours({ from: 'summer', to: 'autumn', amount: 0.5 }).hill).toBe(
      'color-mix(in oklab, var(--season-summer-hill) 50%, var(--season-autumn-hill))',
    )
  })

  it('is winter only in winter', () => {
    expect(winterShare({ from: 'winter', to: 'winter', amount: 0 })).toBe(1)
    expect(winterShare({ from: 'winter', to: 'spring', amount: 0.25 })).toBe(0.75)
    expect(winterShare({ from: 'summer', to: 'summer', amount: 0 })).toBe(0)
  })
})

describe('seasonLine', () => {
  it('names the season and year', () => {
    expect(seasonLine(2026.9)).toBe('Late autumn, 2026')
    expect(seasonLine(2019.01)).toBe('Midwinter, 2019')
  })
})
