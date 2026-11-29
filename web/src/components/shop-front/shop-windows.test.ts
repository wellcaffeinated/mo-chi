import { describe, expect, it } from 'vitest'
import { createTimeTrack } from '../../lib/time-track.ts'
import { slotsBetween, slotWidthOf, windowedStretch, windowWidth } from './shop-windows.ts'

// 2020 to the middle of 2022, 1200 px a year, starting 100 px along the track.
const TRACK = createTimeTrack({
  firstYear: 2020,
  today: 2022.5,
  yearWidth: 1200,
  leadIn: 100,
  stillToCome: 300,
})

describe('slotWidthOf', () => {
  it('splits a year evenly', () => {
    expect(slotWidthOf(TRACK, 4)).toBe(300)
  })
})

describe('slotsBetween', () => {
  it('gives the slots overlapping a stretch, each knowing its year', () => {
    const slots = slotsBetween({ track: TRACK, windowsPerYear: 4, from: 1000, to: 1700 })
    expect(slots).toEqual([
      { x: 1000, year: 2020, isFirstOfYear: false },
      { x: 1300, year: 2021, isFirstOfYear: true },
      { x: 1600, year: 2021, isFirstOfYear: false },
    ])
  })

  it('has no slots before the first year', () => {
    const slots = slotsBetween({ track: TRACK, windowsPerYear: 4, from: 0, to: 350 })
    expect(slots.map((slot) => slot.x)).toEqual([100])
  })

  it('stops at the end of this year', () => {
    const slots = slotsBetween({ track: TRACK, windowsPerYear: 4, from: 3500, to: 9000 })
    expect(slots.map((slot) => slot.x)).toEqual([3400])
  })
})

describe('windowedStretch', () => {
  it('runs from the first year to the end of this one', () => {
    expect(windowedStretch(TRACK)).toEqual({ start: 100, end: 3700 })
  })
})

describe('windowWidth', () => {
  it('follows the height and shape', () => {
    expect(windowWidth({ height: 200, shape: 1.1, slotWidth: 300, leastWall: 20 })).toBeCloseTo(220)
  })

  it('always leaves some wall between windows', () => {
    expect(windowWidth({ height: 300, shape: 1.2, slotWidth: 300, leastWall: 20 })).toBe(280)
  })
})
