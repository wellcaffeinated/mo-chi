import { describe, expect, it } from 'vitest'
import { dragRoll, maxRoll, shelfPose, snapTarget } from './shelf-roll.ts'

const SHAPE = { visibleShelves: 3, shelfHeight: 80, depth: 120 }

describe('shelfPose', () => {
  it('puts whole shelves at the front, one under the other', () => {
    expect([0, 1, 2].map((position) => shelfPose(position, SHAPE))).toEqual([
      { y: 0, depth: 0, opacity: 1 },
      { y: 80, depth: 0, opacity: 1 },
      { y: 160, depth: 0, opacity: 1 },
    ])
  })

  it('takes the leaving shelf up and round to the back, fading', () => {
    const halfway = shelfPose(-0.5, SHAPE)
    const gone = shelfPose(-1, SHAPE)
    expect(halfway.y).toBeLessThan(0)
    expect(halfway.depth).toBeGreaterThan(0)
    expect(gone.depth).toBeCloseTo(SHAPE.depth)
    expect(gone.opacity).toBeCloseTo(0)
  })

  it('brings the arriving shelf round from the back at the bottom', () => {
    const arriving = shelfPose(2.75, SHAPE)
    expect(arriving.y).toBeGreaterThan(160)
    expect(arriving.depth).toBeGreaterThan(shelfPose(2.25, SHAPE).depth)
    expect(arriving.opacity).toBeLessThan(shelfPose(2.25, SHAPE).opacity)
  })

  it('hands over to the pulley without a jump in place or speed', () => {
    const step = 0.001
    for (const edge of [0, 2]) {
      const before = shelfPose(edge + step, SHAPE)
      const after = shelfPose(edge - step, SHAPE)
      expect(Math.abs(after.y - before.y)).toBeCloseTo(2 * step * SHAPE.shelfHeight, 2)
      expect(after.depth + before.depth).toBeLessThan(0.01)
    }
  })
})

describe('rolling', () => {
  it('stops with the last shelf at the bottom', () => {
    expect(maxRoll(7, SHAPE)).toBe(4)
    expect(maxRoll(2, SHAPE)).toBe(0)
  })

  it('gives a little past either end while dragging', () => {
    expect(dragRoll(-1, { shelfCount: 7, shape: SHAPE, overscroll: 0.35 })).toBe(-0.35)
    expect(dragRoll(9, { shelfCount: 7, shape: SHAPE, overscroll: 0.35 })).toBe(4.35)
  })

  it('snaps to the nearest whole shelf', () => {
    expect(snapTarget({ roll: 1.4, speed: 0, flick: 4, shelfCount: 7, shape: SHAPE })).toBe(1)
    expect(snapTarget({ roll: -0.3, speed: 0, flick: 4, shelfCount: 7, shape: SHAPE })).toBe(0)
  })

  it('carries a flick on to a further shelf', () => {
    expect(snapTarget({ roll: 1.4, speed: 0.5, flick: 4, shelfCount: 7, shape: SHAPE })).toBe(3)
    expect(snapTarget({ roll: 1.4, speed: 0.5, flick: 0, shelfCount: 7, shape: SHAPE })).toBe(1)
    expect(snapTarget({ roll: 3.6, speed: 5, flick: 4, shelfCount: 7, shape: SHAPE })).toBe(4)
  })
})
