import { describe, expect, it } from 'vitest'
import { crossedLine, nearestTo } from './scroll-triggers.ts'

describe('crossedLine', () => {
  it('finds positions passed in either direction', () => {
    const positions = [0, 10, 20, 30]
    expect(crossedLine({ from: 5, to: 25, positions })).toEqual([1, 2])
    expect(crossedLine({ from: 25, to: 5, positions })).toEqual([1, 2])
    expect(crossedLine({ from: 5, to: 5, positions })).toEqual([])
  })
})

describe('nearestTo', () => {
  it('returns the closest few, closest first', () => {
    expect(nearestTo({ line: 12, positions: [0, 10, 20, 30], count: 2 })).toEqual([1, 2])
  })
})
