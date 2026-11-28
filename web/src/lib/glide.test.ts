import { describe, expect, it } from 'vitest'
import { easeOutCubic } from './glide.ts'

describe('easeOutCubic', () => {
  it('starts at 0, ends at 1 and is past halfway by the middle', () => {
    expect(easeOutCubic(0)).toBe(0)
    expect(easeOutCubic(1)).toBe(1)
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5)
  })
})
