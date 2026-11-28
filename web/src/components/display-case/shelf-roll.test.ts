import { describe, expect, it } from 'vitest'
import { dragRoll, isInGlass, maxRoll, shelfPose, shownHeight, snapTarget } from './shelf-roll.ts'

const SHAPE = { visibleShelves: 3, shelfHeight: 80 }

describe('shelfPose', () => {
  it('lays whole shelves flat, one under the other', () => {
    expect([0, 1, 2].map((position) => shelfPose(position, SHAPE))).toEqual([
      { y: 0, hinge: 'middle', angle: 0 },
      { y: 80, hinge: 'middle', angle: 0 },
      { y: 160, hinge: 'middle', angle: 0 },
    ])
  })

  it('folds the leaving shelf back under the cornice', () => {
    const pose = shelfPose(-0.5, SHAPE)
    expect(pose.hinge).toBe('top')
    expect(pose.angle).toBeCloseTo(-60)
  })

  it('unfolds the arriving shelf up from the plinth', () => {
    const pose = shelfPose(2.75, SHAPE)
    expect(pose.hinge).toBe('bottom')
    expect(pose.y).toBe(160)
    expect(pose.angle).toBeCloseTo(Math.acos(0.25) * (180 / Math.PI))
  })

  it('keeps the glass exactly full at every roll', () => {
    for (let step = 0; step <= 40; step += 1) {
      const roll = step / 10
      const shown = [0, 1, 2, 3, 4, 5, 6]
        .map((index) => index - roll)
        .filter((position) => isInGlass(position, SHAPE))
        .map((position) => shownHeight(shelfPose(position, SHAPE), SHAPE))
      const total = shown.reduce((sum, height) => sum + height, 0)
      expect(total).toBeCloseTo(SHAPE.visibleShelves * SHAPE.shelfHeight)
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
