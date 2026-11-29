import { describe, expect, it } from 'vitest'
import { DEFAULT_PILE, pileSpots } from './pile-spots.ts'

interface Moment {
  id: string
  x: number
  squat: number
}

function pile(moments: readonly Moment[], overrides: Partial<typeof DEFAULT_PILE> = {}) {
  return pileSpots(moments, {
    ...DEFAULT_PILE,
    ...overrides,
    xOf: (moment) => moment.x,
    squatOf: (moment) => moment.squat,
  })
}

const at = (id: string, x: number, squat = 1): Moment => ({ id, x, squat })

describe('pileSpots', () => {
  it('leaves a mochi alone on the counter', () => {
    expect(pile([at('a', 10)])).toEqual([{ item: at('a', 10), x: 10, bottom: 0, stack: 1 }])
  })

  it('keeps far-apart mochi each on the counter at their own x', () => {
    const spots = pile([at('a', 10), at('b', 100), at('c', 200)])
    expect(spots).toEqual([
      { item: at('a', 10), x: 10, bottom: 0, stack: 1 },
      { item: at('b', 100), x: 100, bottom: 0, stack: 1 },
      { item: at('c', 200), x: 200, bottom: 0, stack: 1 },
    ])
  })

  it('piles the second mochi on the first, leaning right and rising a share of its height', () => {
    const spots = pile([at('a', 10), at('b', 20)])
    expect(spots[0]).toMatchObject({ x: 10, bottom: 0, stack: 1 })
    expect(spots[1]).toMatchObject({ x: 10 + 5, bottom: 42 * 0.72, stack: 2 })
  })

  it('leaves the third leaning back the other way and higher still', () => {
    const spots = pile([at('a', 10), at('b', 20), at('c', 30)])
    expect(spots[1]).toMatchObject({ x: 15, stack: 2 })
    expect(spots[2]).toMatchObject({ x: 15 - 5, stack: 3 })
    expect(spots[2]?.bottom).toBeCloseTo(42 * 0.72 + 42 * 0.72)
  })

  it('sits a mochi beside a full pile, nudged along, starting a new pile', () => {
    // a, b and c pile (b leans right, c leans back over a, so the pile's x stays ~10); d is
    // close to that pile but would be stack 4, so it sits nudged along from it instead.
    const spots = pile([at('a', 10), at('b', 20), at('c', 32), at('d', 34)])
    expect(spots[0]).toMatchObject({ x: 10, stack: 1 })
    expect(spots[1]).toMatchObject({ x: 15, stack: 2 })
    expect(spots[2]).toMatchObject({ x: 10, stack: 3 })
    expect(spots[3]).toMatchObject({ x: 10 + 24, bottom: 0, stack: 1 })
  })

  it("uses the mochi below's height, so squatting mochi pile lower", () => {
    // Only the mochi below counts: b squatting does not change how far b rises.
    const spots = pile([at('a', 10, 1), at('b', 20, 2)])
    expect(spots[1]?.bottom).toBeCloseTo((42 / 1) * 0.72)
    // a squats to half its height, so b rises half as far.
    const squat = pile([at('a', 10, 2), at('b', 20, 1)])
    expect(squat[1]?.bottom).toBeCloseTo((42 / 2) * 0.72)
  })

  it('sorts by time whatever the order given', () => {
    const spots = pile([at('b', 20), at('a', 10)])
    expect(spots.map((spot) => spot.item.id)).toEqual(['a', 'b'])
  })

  it('decides closeness by the placed x, not the raw time, as in the sketch', () => {
    // With a pile of two (stackMost 2), b sits leaned right of a. c is 28 px from a's raw x,
    // so it is not close to the pile's ground, but it is within 26 px of b's leaned x, so it
    // is caught by the pile and sits nudged along from it.
    const spots = pile([at('a', 10), at('b', 20), at('c', 38)], { stackMost: 2 })
    expect(spots[1]).toMatchObject({ x: 15, stack: 2 })
    expect(spots[2]).toMatchObject({ x: 15 + 24, bottom: 0, stack: 1 })
  })

  it('keeps the settings tunable', () => {
    const [, tight] = pile([at('a', 10), at('b', 20)], { stackWithinPx: 5 })
    expect(tight).toMatchObject({ bottom: 0, stack: 1 })

    const tall = pile([at('a', 10), at('b', 20), at('c', 32), at('d', 34)], { stackMost: 4 })
    expect(tall.map((spot) => spot.stack)).toEqual([1, 2, 3, 4])
  })
})
