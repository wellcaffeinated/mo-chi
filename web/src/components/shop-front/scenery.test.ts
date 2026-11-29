import { describe, expect, it } from 'vitest'
import { createTimeTrack } from '../../lib/time-track.ts'
import { groundGradient, plantTrees } from './scenery.ts'

const TRACK = createTimeTrack({
  firstYear: 2020,
  today: 2022.5,
  yearWidth: 1200,
  leadIn: 100,
  stillToCome: 300,
})
const TREES = { track: TRACK, step: 50, skipChance: 0.3, seed: 7, scale: 1 }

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
    const june = trees.find((tree) => tree.x > TRACK.xOf(2021.43) && tree.x < TRACK.xOf(2021.48))
    expect(january).toMatchObject({ shape: 'bare', snowy: 1 })
    expect(june).toMatchObject({ shape: 'leafy', leaf: 'var(--leaf-summer)' })
  })

  it('plants nothing past today', () => {
    const trees = plantTrees(TREES)
    expect(Math.max(...trees.map((tree) => tree.x))).toBeLessThan(TRACK.todayX + 50)
  })
})

describe('groundGradient', () => {
  it('puts each season at its place in every year', () => {
    expect(groundGradient(TRACK)).toContain(
      `var(--season-spring-ground) ${Math.round(TRACK.xOf(2021.3))}px`,
    )
  })
})
