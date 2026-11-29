import { describe, expect, it } from 'vitest'
import { catchUp, seasonalTreeLook, treeLead } from './scroll-seasons.ts'

describe('seasonalTreeLook', () => {
  it('is bare and snowy in midwinter, budding in March, in full leaf in summer', () => {
    expect(seasonalTreeLook(0.05)).toMatchObject({ leaves: 0, snow: 1 })
    expect(seasonalTreeLook(0.24)).toMatchObject({ leaves: 0, buds: 1, snow: 0 })
    expect(seasonalTreeLook(0.52)).toMatchObject({ leaves: 1, colour: 'var(--leaf-summer)' })
  })

  it('grows its crown in gradually', () => {
    expect(seasonalTreeLook(0.27).leaves).toBeCloseTo(0.5)
  })

  it('blends leaf colours between stops', () => {
    expect(seasonalTreeLook(0.47).colour).toBe(
      'color-mix(in oklab, var(--leaf-fresh) 50%, var(--leaf-summer))',
    )
  })

  it('wraps round the year', () => {
    expect(seasonalTreeLook(3.25)).toEqual(seasonalTreeLook(0.25))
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
