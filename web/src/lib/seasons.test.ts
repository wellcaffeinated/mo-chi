import { describe, expect, it } from 'vitest'
import { frostAt, sceneColoursAt, seasonLine, seasonsAround } from './seasons.ts'

describe('seasonsAround', () => {
  it('is fully in a season at its key', () => {
    const around = seasonsAround(0.3)
    expect(around.from.name).toBe('spring')
    expect(around.amount).toBe(0)
  })

  it('blends halfway between two seasons', () => {
    const around = seasonsAround(0.425)
    expect([around.from.name, around.to.name]).toEqual(['spring', 'summer'])
    expect(around.amount).toBeCloseTo(0.5)
  })

  it('wraps from autumn round to winter across the new year', () => {
    const lateDecember = seasonsAround(0.99)
    expect([lateDecember.from.name, lateDecember.to.name]).toEqual(['autumn', 'winter'])
    const firstOfJanuary = seasonsAround(0.01)
    expect([firstOfJanuary.from.name, firstOfJanuary.to.name]).toEqual(['autumn', 'winter'])
    expect(firstOfJanuary.amount).toBeGreaterThan(lateDecember.amount)
  })
})

describe('sceneColoursAt', () => {
  it('mixes the two seasons tokens for every part', () => {
    const colours = sceneColoursAt(0.3)
    expect(colours.hill).toBe(
      'color-mix(in oklab, var(--season-spring-hill) 100%, var(--season-summer-hill))',
    )
  })
})

describe('frostAt', () => {
  it('is full in midwinter and gone in summer', () => {
    expect(frostAt(0.04)).toBeCloseTo(1)
    expect(frostAt(0.55)).toBe(0)
  })
})

describe('seasonLine', () => {
  it('names the season and year', () => {
    expect(seasonLine(2026.9)).toBe('Late autumn, 2026')
    expect(seasonLine(2019.01)).toBe('Midwinter, 2019')
  })
})
