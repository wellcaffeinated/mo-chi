import { describe, expect, it } from 'vitest'
import { faceLabel } from './moods.ts'

describe('faceLabel', () => {
  it('names each face, and no face', () => {
    expect(faceLabel(1)).toBe('rough')
    expect(faceLabel(5)).toBe('wonderful')
    expect(faceLabel(null)).toBe('no mood')
  })
})
