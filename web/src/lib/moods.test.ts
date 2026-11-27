import { describe, expect, it } from 'vitest'
import { moodLabel } from './moods.ts'

describe('moodLabel', () => {
  it('names each mood', () => {
    expect(moodLabel(1)).toBe('rough')
    expect(moodLabel(5)).toBe('wonderful')
  })
  it('falls back to no mood', () => {
    expect(moodLabel(null)).toBe('no mood')
    expect(moodLabel(9)).toBe('no mood')
  })
})
