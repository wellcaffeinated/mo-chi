import { describe, expect, it } from 'vitest'
import {
  catchUp,
  seasonalTreeLook,
  seasonStepAt,
  stepColours,
  stepFrost,
  treeLead,
  treeNature,
} from './scroll-seasons.ts'

const TWO_WEEKS = 14 / 365
const PLAIN = { blossoms: false, autumnColour: 'var(--leaf-autumn)' }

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

describe('stepColours and stepFrost', () => {
  it('uses one season plainly, or mixes two during a change', () => {
    expect(stepColours({ from: 'summer', to: 'summer', amount: 0 }).hill).toBe(
      'var(--season-summer-hill)',
    )
    expect(stepColours({ from: 'summer', to: 'autumn', amount: 0.5 }).hill).toBe(
      'color-mix(in oklab, var(--season-summer-hill) 50%, var(--season-autumn-hill))',
    )
  })

  it('frosts only in winter', () => {
    expect(stepFrost({ from: 'winter', to: 'winter', amount: 0 })).toBe(1)
    expect(stepFrost({ from: 'winter', to: 'spring', amount: 0.25 })).toBe(0.75)
    expect(stepFrost({ from: 'summer', to: 'summer', amount: 0 })).toBe(0)
  })
})

describe('seasonalTreeLook', () => {
  const look = (season: 'winter' | 'spring' | 'summer' | 'autumn', nature = PLAIN) =>
    seasonalTreeLook({ from: season, to: season, amount: 0 }, nature)

  it('is snowy and bare in winter, budding in spring, green in summer, its own colour in autumn', () => {
    expect(look('winter')).toMatchObject({ leaves: 0, snow: 1 })
    expect(look('spring')).toMatchObject({ leaves: 0, buds: 1 })
    expect(look('summer')).toMatchObject({ leaves: 1, colour: 'var(--leaf-summer)' })
    expect(look('autumn')).toMatchObject({ leaves: 1, colour: 'var(--leaf-autumn)' })
  })

  it('has pink blossoms on bare branches in spring if it is a blossoming tree', () => {
    expect(look('spring', { ...PLAIN, blossoms: true })).toMatchObject({
      leaves: 0,
      buds: 1,
      blossomBuds: true,
    })
    expect(look('spring')).toMatchObject({ blossomBuds: false })
  })

  it('grows its crown in the summer colour, not some in-between one', () => {
    const changing = seasonalTreeLook({ from: 'spring', to: 'summer', amount: 0.5 }, PLAIN)
    expect(changing).toMatchObject({ leaves: 0.5, buds: 0.5, colour: 'var(--leaf-summer)' })
  })
})

describe('treeNature', () => {
  it('makes about the asked share of trees blossom, the same every time', () => {
    const xs = Array.from({ length: 1000 }, (_tree, index) => index * 37)
    const blossoming = xs.filter((x) => treeNature(x, { blossomShare: 0.2 }).blossoms).length
    expect(blossoming).toBeGreaterThan(150)
    expect(blossoming).toBeLessThan(250)
    expect(treeNature(1234, { blossomShare: 0.2 })).toEqual(treeNature(1234, { blossomShare: 0.2 }))
  })
})

describe('treeLead', () => {
  it('is stable per tree and within the limit', () => {
    expect(treeLead(1234, { mostDays: 10 })).toBe(treeLead(1234, { mostDays: 10 }))
    for (const x of [0, 50, 999, 12345]) {
      expect(Math.abs(treeLead(x, { mostDays: 10 }))).toBeLessThanOrEqual(10 / 365)
    }
  })
})

describe('catchUp', () => {
  it('jumps straight there with no catch-up time', () => {
    expect(catchUp({ from: 2020, to: 2021, elapsedMs: 16, seconds: 0 })).toBe(2021)
  })

  it('closes most of the gap in about the catch-up time', () => {
    const after = catchUp({ from: 2020, to: 2021, elapsedMs: 500, seconds: 0.5 })
    expect(after).toBeGreaterThan(2020.6)
    expect(after).toBeLessThan(2021)
  })
})
