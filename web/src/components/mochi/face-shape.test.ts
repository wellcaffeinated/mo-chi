import { describe, expect, it } from 'vitest'
import { faceShape } from './face-shape.ts'

describe('faceShape', () => {
  it('draws a plain face with no blush when there is no valence', () => {
    const face = faceShape({ valence: null })
    expect(face.blush.opacity).toBe(0)
    expect(face.eyes.kind).toBe('dot')
    expect(face.brows).toBeNull()
  })

  it('smiles wider as the valence rises, and opens on the best days', () => {
    expect(faceShape({ valence: 2 }).mouth.filled).toBe(false)
    expect(faceShape({ valence: 5 }).mouth.filled).toBe(true)
    expect(faceShape({ valence: 5 }).eyes.kind).toBe('happy-arc')
  })

  it('looks down, frowns and worries on heavy days', () => {
    const heavy = faceShape({ valence: -5 })
    expect(heavy.eyes.kind).toBe('squeeze')
    expect(heavy.eyes.y).toBeGreaterThan(faceShape({ valence: 0 }).eyes.y)
    expect(heavy.brows).not.toBeNull()
    expect(heavy.blush.opacity).toBe(0)
  })

  it('gives every valence its own mouth', () => {
    const mouths = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(
      (valence) => faceShape({ valence }).mouth.path,
    )
    expect(new Set(mouths).size).toBe(mouths.length)
  })

  it('adds a tear for a happy tear and calm eyes for a sad nod', () => {
    expect(faceShape({ valence: 1, blend: 'happy-tear' }).tear).not.toBeNull()
    const nod = faceShape({ valence: -1, blend: 'sad-nod' })
    expect(nod.eyes.kind).toBe('calm-arc')
    expect(nod.brows).toBeNull()
  })

  it('moves the eyes apart with the spacing quirk', () => {
    const wide = faceShape({ valence: 0, eyeSpacing: 1 })
    const usual = faceShape({ valence: 0 })
    expect(wide.eyes.rightX - wide.eyes.leftX).toBeCloseTo(usual.eyes.rightX - usual.eyes.leftX + 1)
  })
})
