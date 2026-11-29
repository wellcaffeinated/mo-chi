import { describe, expect, it } from 'vitest'
import { createTimeTrack } from '../../lib/time-track.ts'
import { layerShift, plantTrees } from './scenery.ts'

const TRACK = createTimeTrack({
  firstYear: 2020,
  today: 2022.5,
  yearWidth: 1200,
  leadIn: 100,
  stillToCome: 300,
})
const TREES = { track: TRACK, step: 50, skipChance: 0.3, seed: 7, scale: 1, speed: 1 }

describe('plantTrees', () => {
  it('grows the same trees every time', () => {
    expect(plantTrees(TREES)).toEqual(plantTrees(TREES))
  })

  it('keeps the other trees where they were when more are skipped', () => {
    const some = plantTrees(TREES)
    const fewer = plantTrees({ ...TREES, skipChance: 0.6 })
    const xs = new Set(some.map((tree) => tree.x))
    expect(fewer.length).toBeLessThan(some.length)
    expect(fewer.every((tree) => xs.has(tree.x))).toBe(true)
  })

  it('keeps trees as far apart on a slower layer, so it holds fewer', () => {
    const near = plantTrees({ ...TREES, skipChance: 0 })
    const far = plantTrees({ ...TREES, skipChance: 0, speed: 0.5 })
    const meanGap = (trees: { x: number }[]) =>
      ((trees.at(-1)?.x ?? 0) - (trees[0]?.x ?? 0)) / (trees.length - 1)
    expect(far.length).toBeCloseTo(near.length / 2, -1)
    expect(meanGap(far)).toBeCloseTo(50, -1)
  })

  it('plants nothing past today', () => {
    const trees = plantTrees(TREES)
    expect(Math.max(...trees.map((tree) => tree.x))).toBeLessThan(TRACK.todayX + 50)
  })
})

describe('layerShift', () => {
  it('moves with the counter at full speed', () => {
    expect(layerShift({ offset: 500, viewWidth: 400, speed: 1 })).toBe(-500)
  })

  it('shows the same point in the middle of the screen at any speed', () => {
    const offset = 1000
    const viewWidth = 400
    const speed = 0.6
    const middleOfTrack = offset + viewWidth / 2
    const shift = layerShift({ offset, viewWidth, speed })
    expect(speed * middleOfTrack + shift).toBeCloseTo(viewWidth / 2)
  })
})
