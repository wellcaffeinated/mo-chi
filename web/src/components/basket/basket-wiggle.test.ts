import { describe, expect, it } from 'vitest'
import {
  createWobbles,
  DEFAULT_WIGGLE,
  joltWobbles,
  stepWobbles,
  wobbleTransform,
} from './basket-wiggle.ts'

const MOCHI = [
  { seed: 'a', row: 0 },
  { seed: 'b', row: 0 },
  { seed: 'c', row: 3 },
]

function settle(wobbles: ReturnType<typeof createWobbles>) {
  let frames = 0
  while (stepWobbles(wobbles, DEFAULT_WIGGLE) && frames < 1000) frames += 1
  return frames
}

describe('wobbles', () => {
  it('start at rest and stay there without a jolt', () => {
    const wobbles = createWobbles(MOCHI, DEFAULT_WIGGLE)
    expect(stepWobbles(wobbles, DEFAULT_WIGGLE)).toBe(false)
    expect(wobbles.map(wobbleTransform)).toContain('skewX(0.00deg) scale(1.000, 1.000)')
  })

  it('wiggle after a jolt, within their limits, then come to rest', () => {
    const wobbles = createWobbles(MOCHI, DEFAULT_WIGGLE)
    joltWobbles(wobbles, 40, DEFAULT_WIGGLE)
    let biggest = 0
    for (const _frame of Array.from({ length: 30 })) {
      stepWobbles(wobbles, DEFAULT_WIGGLE)
      for (const wobble of wobbles) {
        biggest = Math.max(biggest, Math.abs(wobble.squash))
        expect(Math.abs(wobble.squash)).toBeLessThanOrEqual(DEFAULT_WIGGLE.mostSquash)
        expect(Math.abs(wobble.sway)).toBeLessThanOrEqual(DEFAULT_WIGGLE.mostSway)
      }
    }
    expect(biggest).toBeGreaterThan(0.01)
    expect(settle(wobbles)).toBeLessThan(1000)
  })

  it('feel a huge jolt no more than the biggest jolt felt', () => {
    const flicked = createWobbles(MOCHI, DEFAULT_WIGGLE)
    const capped = createWobbles(MOCHI, DEFAULT_WIGGLE)
    joltWobbles(flicked, 500, DEFAULT_WIGGLE)
    joltWobbles(capped, DEFAULT_WIGGLE.mostJolt, DEFAULT_WIGGLE)
    expect(flicked).toEqual(capped)
  })

  it('move out of step: each feels a jolt at its own time and bounces at its own speed', () => {
    const many = Array.from({ length: 12 }, (_mochi, index) => ({ seed: `m${index}`, row: 0 }))
    const wobbles = createWobbles(many, DEFAULT_WIGGLE)
    joltWobbles(wobbles, 20, DEFAULT_WIGGLE)
    // Compare how each one moves, independent of how strongly it answers.
    const paths = wobbles.map(() => [] as number[])
    for (const _frame of Array.from({ length: 20 })) {
      stepWobbles(wobbles, DEFAULT_WIGGLE)
      for (const [index, wobble] of wobbles.entries()) {
        paths[index]?.push(wobble.squash / wobble.response)
      }
    }
    const peakFrames = new Set(paths.map((path) => path.indexOf(Math.max(...path))))
    expect(peakFrames.size).toBeGreaterThan(3)
  })

  it('in step without any spread', () => {
    const same = { ...DEFAULT_WIGGLE, springSpread: 0, mostLag: 1 }
    const wobbles = createWobbles(MOCHI, same)
    joltWobbles(wobbles, 20, same)
    stepWobbles(wobbles, same)
    const [first, second] = wobbles
    expect((first?.squash ?? 0) / (first?.response ?? 1)).toBeCloseTo(
      (second?.squash ?? 0) / (second?.response ?? 1),
    )
  })

  it('answer more higher up the heap, the same way every time', () => {
    const [bottom, , top] = createWobbles(MOCHI, { ...DEFAULT_WIGGLE, perRow: 0.5 })
    expect(top?.response).toBeGreaterThan(bottom?.response ?? Infinity)
    expect(createWobbles(MOCHI, DEFAULT_WIGGLE)).toEqual(createWobbles(MOCHI, DEFAULT_WIGGLE))
  })
})
