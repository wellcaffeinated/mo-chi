import { describe, expect, it } from 'vitest'
import { catchUp, easeOutCubic } from './glide.ts'

describe('easeOutCubic', () => {
  it('starts at 0, ends at 1 and is past halfway by the middle', () => {
    expect(easeOutCubic(0)).toBe(0)
    expect(easeOutCubic(1)).toBe(1)
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5)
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
