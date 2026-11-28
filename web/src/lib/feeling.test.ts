import { describe, expect, it } from 'vitest'
import { readFeeling } from './feeling.ts'

describe('readFeeling', () => {
  it('is plain when no mood has a valence', () => {
    expect(readFeeling([{ valence: null }])).toEqual({
      average: null,
      spread: 0,
      face: null,
      temperament: 'plain',
      blend: null,
    })
    expect(readFeeling([]).temperament).toBe('plain')
  })

  it('takes the temperament from the face band', () => {
    expect(readFeeling([{ valence: -5 }]).temperament).toBe('very-negative')
    expect(readFeeling([{ valence: -2 }]).temperament).toBe('negative')
    expect(readFeeling([{ valence: 0 }]).temperament).toBe('neutral')
    expect(readFeeling([{ valence: 2 }]).temperament).toBe('positive')
    expect(readFeeling([{ valence: 5 }]).temperament).toBe('very-positive')
  })

  it('ignores moods without a valence', () => {
    expect(readFeeling([{ valence: 4 }, { valence: null }]).average).toBe(4)
  })

  it('blends moods far apart into a combined face', () => {
    expect(readFeeling([{ valence: 4 }, { valence: -2 }]).blend).toBe('happy-tear')
    expect(readFeeling([{ valence: -4 }, { valence: 2 }]).blend).toBe('sad-nod')
    expect(readFeeling([{ valence: 3 }, { valence: 1 }]).blend).toBeNull()
  })

  it('takes the mixed threshold as an option', () => {
    const moods = [{ valence: 3 }, { valence: 1 }]
    expect(readFeeling(moods, { mixedSpread: 2 }).blend).toBe('happy-tear')
    expect(readFeeling(moods).spread).toBe(2)
  })
})
