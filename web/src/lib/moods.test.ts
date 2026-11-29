import { describe, expect, it } from 'vitest'
import { chipMoods, faceLabel, flavourLabel } from './moods.ts'

describe('chipMoods', () => {
  it('keeps the six most used, in order', () => {
    const moods = ['happy', 'calm', 'sad', 'tired', 'proud', 'scared', 'excited', 'bored']
    expect(chipMoods(moods)).toEqual(moods.slice(0, 6))
    expect(chipMoods(['happy'])).toEqual(['happy'])
  })
})

describe('flavourLabel', () => {
  it('says how the mochi turned out, from burnt to fresh, and plain with no mood', () => {
    expect(([1, 2, 3, 4, 5] as const).map(flavourLabel)).toEqual([
      'a burnt mochi',
      'a stale mochi',
      'a bland mochi',
      'a sweet mochi',
      'a fresh mochi',
    ])
    expect(flavourLabel(null)).toBe('a plain mochi')
  })
})

describe('faceLabel', () => {
  it('names each face, and no face', () => {
    expect(faceLabel(1)).toBe('rough')
    expect(faceLabel(5)).toBe('wonderful')
    expect(faceLabel(null)).toBe('no mood')
  })
})
