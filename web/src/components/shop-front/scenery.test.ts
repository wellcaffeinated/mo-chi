import { describe, expect, it } from 'vitest'
import { createTimeTrack } from '../../lib/time-track.ts'
import { groundGradient, layerShift, plantTrees } from './scenery.ts'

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

  it('dresses a tree for its own month: bare and snowy in January, in leaf in June', () => {
    const trees = plantTrees({ ...TREES, skipChance: 0 })
    const january = trees.find((tree) => tree.x > TRACK.xOf(2021.01) && tree.x < TRACK.xOf(2021.07))
    const june = trees.find((tree) => tree.x > TRACK.xOf(2021.47) && tree.x < TRACK.xOf(2021.55))
    expect(january).toMatchObject({ shape: 'bare', snowy: 1 })
    expect(june).toMatchObject({ shape: 'leafy', leaf: 'var(--leaf-summer)' })
  })

  it('keeps trees as far apart on a slower layer, so it holds fewer', () => {
    const near = plantTrees({ ...TREES, skipChance: 0 })
    const far = plantTrees({ ...TREES, skipChance: 0, speed: 0.5 })
    const meanGap = (trees: { x: number }[]) =>
      ((trees.at(-1)?.x ?? 0) - (trees[0]?.x ?? 0)) / (trees.length - 1)
    expect(far.length).toBeCloseTo(near.length / 2, -1)
    expect(meanGap(far)).toBeCloseTo(50, -1)
  })

  it('gives March trees green buds on bare branches', () => {
    const trees = plantTrees({ ...TREES, skipChance: 0 })
    const march = trees.find((tree) => tree.x > TRACK.xOf(2021.18) && tree.x < TRACK.xOf(2021.24))
    expect(march?.shape).toBe('budding')
  })

  it('plants nothing past today', () => {
    const trees = plantTrees(TREES)
    expect(Math.max(...trees.map((tree) => tree.x))).toBeLessThan(TRACK.todayX + 50)
  })
})

describe('groundGradient', () => {
  it('puts each season at its place in every year', () => {
    expect(groundGradient(TRACK, { speed: 1, pad: 0 })).toContain(
      `var(--season-spring-ground) ${Math.round(TRACK.xOf(2021.3))}px`,
    )
  })

  it('draws a slower layer smaller, after its padding', () => {
    expect(groundGradient(TRACK, { speed: 0.5, pad: 400 })).toContain(
      `var(--season-spring-ground) ${Math.round(400 + 0.5 * TRACK.xOf(2021.3))}px`,
    )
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
