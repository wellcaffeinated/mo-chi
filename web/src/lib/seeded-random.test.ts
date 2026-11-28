import { describe, expect, it } from 'vitest'
import { createSeededRandom, hashSeed } from './seeded-random.ts'

describe('seeded random', () => {
  it('repeats for the same seed', () => {
    const first = createSeededRandom(hashSeed('moment-1'))
    const second = createSeededRandom(hashSeed('moment-1'))
    expect([first(), first(), first()]).toEqual([second(), second(), second()])
  })

  it('differs between seeds and stays in [0, 1)', () => {
    expect(hashSeed('a')).not.toBe(hashSeed('b'))
    const random = createSeededRandom(7)
    for (const value of Array.from({ length: 500 }, random)) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })
})
