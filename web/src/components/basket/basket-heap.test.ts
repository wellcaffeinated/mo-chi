import { describe, expect, it } from 'vitest'
import { heapOnRim, heapRows, mochiPerRow } from './basket-heap.ts'

const OPTIONS = { width: 136, mochiSize: 28, spacing: 0.86, rowRise: 0.55, jitter: 2, seed: 'sad' }

describe('mochiPerRow', () => {
  it('fits as many as the rim holds, at least one', () => {
    expect(mochiPerRow({ width: 136, mochiSize: 28, spacing: 1 })).toBe(4)
    expect(mochiPerRow({ width: 136, mochiSize: 28, spacing: 0.86 })).toBe(5)
    expect(mochiPerRow({ width: 10, mochiSize: 28, spacing: 1 })).toBe(1)
  })
})

describe('heapRows', () => {
  it('holds every mochi, the rim row widest, no row wider than the rim', () => {
    for (const count of Array.from({ length: 70 }, (_unused, index) => index)) {
      const rows = heapRows(count, 5)
      expect(rows.reduce((sum, size) => sum + size, 0)).toBe(count)
      expect(rows.every((size) => size >= 1 && size <= 5)).toBe(true)
      expect(rows.every((size, row) => row === 0 || size <= (rows[row - 1] ?? 0))).toBe(true)
    }
  })

  it('rounds off to a mound', () => {
    expect(heapRows(0, 5)).toEqual([])
    expect(heapRows(1, 5)).toEqual([1])
    expect(heapRows(4, 5)).toEqual([3, 1])
    expect(heapRows(15, 5)).toEqual([5, 4, 3, 2, 1])
    expect(heapRows(20, 5)).toEqual([5, 5, 4, 3, 2, 1])
    expect(heapRows(22, 5)).toEqual([5, 5, 5, 4, 3])
  })
})

describe('heapOnRim', () => {
  it('gives a spot per mochi, inside the rim, rows rising', () => {
    const spots = heapOnRim(30, OPTIONS)
    expect(spots).toHaveLength(30)
    for (const spot of spots) {
      expect(spot.x).toBeGreaterThanOrEqual(OPTIONS.mochiSize / 2)
      expect(spot.x).toBeLessThanOrEqual(OPTIONS.width - OPTIONS.mochiSize / 2)
      expect(spot.lift).toBeGreaterThanOrEqual(0)
    }
    expect(spots[0]?.row).toBe(0)
    expect(spots.at(-1)?.lift).toBeGreaterThan(spots[0]?.lift ?? 0)
  })

  it('always looks the same for the same seed', () => {
    expect(heapOnRim(12, OPTIONS)).toEqual(heapOnRim(12, OPTIONS))
    expect(heapOnRim(12, OPTIONS)).not.toEqual(heapOnRim(12, { ...OPTIONS, seed: 'happy' }))
  })
})
