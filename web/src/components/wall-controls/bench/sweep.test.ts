import { describe, expect, it } from 'vitest'
import { sweepYear } from './sweep.ts'

const sweepAt = (progress: number) => sweepYear({ from: 2026.9, yearsBack: 3, progress })

describe('sweepYear', () => {
  it('starts and ends where it began', () => {
    expect(sweepAt(0)).toBeCloseTo(2026.9)
    expect(sweepAt(1)).toBeCloseTo(2026.9)
  })

  it('is the furthest back halfway through', () => {
    expect(sweepAt(0.5)).toBeCloseTo(2023.9)
  })

  it('stays within the sweep, even past its ends', () => {
    expect(sweepAt(-1)).toBeCloseTo(2026.9)
    expect(sweepAt(2)).toBeCloseTo(2026.9)
  })
})
