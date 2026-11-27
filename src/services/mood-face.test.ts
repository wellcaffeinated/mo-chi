import { describe, expect, it } from 'vitest'
import type { Valence } from '../model.ts'
import { moodFace } from './mood-face.ts'

const moods = (...valences: (Valence | null)[]) => valences.map((valence) => ({ valence }))

describe('moodFace', () => {
  it('is the plain face when no mood has a valence', () => {
    expect(moodFace([])).toBeNull()
    expect(moodFace(moods(null, null))).toBeNull()
  })

  it('buckets the average valence into five faces', () => {
    expect(moodFace(moods(-5))).toBe(1)
    expect(moodFace(moods(-3))).toBe(2)
    expect(moodFace(moods(0))).toBe(3)
    expect(moodFace(moods(2))).toBe(4)
    expect(moodFace(moods(5))).toBe(5)
  })

  it('averages several moods and ignores those without a valence', () => {
    expect(moodFace(moods(4, -2, null))).toBe(4)
    expect(moodFace(moods(4, -4))).toBe(3)
  })
})
