import { describe, expect, it } from 'vitest'
import { chipMoods, faceLabel } from './moods.ts'

describe('chipMoods', () => {
  it('keeps the six most used, in order', () => {
    const moods = ['happy', 'calm', 'sad', 'tired', 'proud', 'scared', 'excited', 'bored']
    expect(chipMoods(moods)).toEqual(moods.slice(0, 6))
    expect(chipMoods(['happy'])).toEqual(['happy'])
  })
})

describe('faceLabel', () => {
  it('names each face, and no face', () => {
    expect(faceLabel(1)).toBe('rough')
    expect(faceLabel(5)).toBe('wonderful')
    expect(faceLabel(null)).toBe('no mood')
  })
})
