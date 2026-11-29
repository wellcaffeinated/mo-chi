import { describe, expect, it } from 'vitest'
import { createSeededRandom } from '../../lib/seeded-random.ts'
import { breezeKeyframes, nextBreeze } from './breeze.ts'

describe('nextBreeze', () => {
  it('counts up and stays within the strength, either way', () => {
    const random = createSeededRandom(3)
    let breeze = { count: 0, degrees: 0 }
    for (const _round of Array.from({ length: 50 })) {
      breeze = nextBreeze(breeze, { degrees: 8, random })
      expect(Math.abs(breeze.degrees)).toBeGreaterThanOrEqual(8 * 0.6)
      expect(Math.abs(breeze.degrees)).toBeLessThanOrEqual(8)
    }
    expect(breeze.count).toBe(50)
  })
})

describe('breezeKeyframes', () => {
  it('starts and ends at rest, with the biggest swing first', () => {
    const frames = breezeKeyframes(10)
    expect(frames[0]?.transform).toBe('skewX(0deg) scaleY(1)')
    expect(frames.at(-1)?.transform).toBe('skewX(0deg) scaleY(1)')
    expect(frames[1]?.transform).toBe('skewX(10.00deg) scaleY(0.940)')
  })
})
