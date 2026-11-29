import { describe, expect, it } from 'vitest'
import {
  centringOffset,
  journeyLayout,
  MIN_SKY,
  openingOffset,
  TODAY_FROM_LEFT,
} from './journey-layout.ts'

const CORNICE = { corniceHeight: 64, loweredCorniceHeight: 16 }
const CONTROLS = 130

describe('journeyLayout', () => {
  it('shows 4 shelves of 70 px on a 390 x 844 phone', () => {
    const layout = journeyLayout({ height: 844, controlsHeight: CONTROLS, ...CORNICE })
    expect(layout.visibleShelves).toBe(4)
    expect(layout.shelfHeight).toBe(70)
    expect(layout.shelvedCaseTop).toBe(844 - 52 - 64 - 280)
  })

  it('leaves at least the wanted sky above the case', () => {
    for (const height of [844, 760, 700, 640, 600]) {
      const layout = journeyLayout({ height, controlsHeight: CONTROLS, ...CORNICE })
      if (layout.visibleShelves > 2) {
        expect(layout.shelvedCaseTop - CONTROLS).toBeGreaterThanOrEqual(MIN_SKY)
      }
    }
  })

  it('shows fewer shelves as the screen gets shorter, never under 2', () => {
    const counts = [844, 700, 640, 560, 300, 100].map(
      (height) => journeyLayout({ height, controlsHeight: CONTROLS, ...CORNICE }).visibleShelves,
    )
    expect(counts).toEqual([...counts].sort((left, right) => right - left))
    expect(counts[0]).toBe(4)
    expect(Math.min(...counts)).toBe(2)
  })

  it('puts the windows between the controls and the lowered counter, and the horizon above the case', () => {
    const layout = journeyLayout({ height: 844, controlsHeight: CONTROLS, ...CORNICE })
    expect(layout.windows.top).toBeGreaterThan(CONTROLS)
    expect(layout.windows.bottom).toBeLessThan(layout.loweredCaseTop)
    expect(layout.horizon).toBeLessThan(layout.shelvedCaseTop)
    expect(layout.loweredCaseTop).toBeGreaterThan(layout.shelvedCaseTop)
  })
})

describe('openingOffset', () => {
  it('opens with today a little in from the left', () => {
    expect(openingOffset({ todayX: 5000, maxOffset: 9000 })).toBe(5000 - TODAY_FROM_LEFT)
  })

  it('stays inside the track', () => {
    expect(openingOffset({ todayX: 50, maxOffset: 9000 })).toBe(0)
    expect(openingOffset({ todayX: 5000, maxOffset: 4000 })).toBe(4000)
  })
})

describe('centringOffset', () => {
  it('puts the position in the middle, kept inside the track', () => {
    expect(centringOffset({ x: 1000, viewWidth: 400, maxOffset: 5000 })).toBe(800)
    expect(centringOffset({ x: 100, viewWidth: 400, maxOffset: 5000 })).toBe(0)
    expect(centringOffset({ x: 6000, viewWidth: 400, maxOffset: 5000 })).toBe(5000)
  })
})
