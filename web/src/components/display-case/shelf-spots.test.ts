import { describe, expect, it } from 'vitest'
import { placeAlongShelf, spotsInView } from './shelf-spots.ts'

const OPTIONS = { xOf: (x: number) => x, nudgeWithin: 26, nudgeBy: 24 }

describe('placeAlongShelf', () => {
  it('sits each mochi on its date, in order', () => {
    expect(placeAlongShelf([300, 100], OPTIONS).map((spot) => spot.x)).toEqual([100, 300])
  })

  it('nudges a crowded mochi along, and the next one after it', () => {
    expect(placeAlongShelf([100, 105, 110, 200], OPTIONS).map((spot) => spot.x)).toEqual([
      100, 124, 148, 200,
    ])
  })
})

describe('spotsInView', () => {
  it('keeps the spots on screen and a margin either side', () => {
    const spots = placeAlongShelf([0, 100, 500, 900], OPTIONS)
    expect(spotsInView(spots, { from: 400, to: 800, margin: 120 }).map((spot) => spot.x)).toEqual([
      500, 900,
    ])
  })
})
