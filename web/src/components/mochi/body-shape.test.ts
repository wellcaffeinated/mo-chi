import { describe, expect, it } from 'vitest'
import { quirksFor, squatFor } from './body-shape.ts'

describe('squatFor', () => {
  it('is flatter for heavier days', () => {
    expect(squatFor(-5)).toBeGreaterThan(squatFor(0))
    expect(squatFor(0)).toBeGreaterThan(squatFor(5))
    expect(squatFor(-9)).toBe(squatFor(-5))
  })
})

describe('quirksFor', () => {
  it('is the same every time for one seed', () => {
    expect(quirksFor('moment-1')).toEqual(quirksFor('moment-1'))
    expect(quirksFor('moment-1')).not.toEqual(quirksFor('moment-2'))
  })

  it('has no quirks at amount 0, apart from the starch offset', () => {
    const { starchX, starchY, ...quirks } = quirksFor('moment-1', { amount: 0 })
    // === treats -0 as 0, where toEqual would not
    expect(Object.values(quirks).every((value) => value === 0)).toBe(true)
    expect(starchX + starchY).toBeGreaterThan(0)
  })
})
