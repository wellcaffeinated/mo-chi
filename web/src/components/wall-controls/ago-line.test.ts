import { describe, expect, it } from 'vitest'
import { agoLine } from './ago-line.ts'

const TODAY = 2026.9
const MONTH = 1 / 12
const agoBy = (years: number) => agoLine(TODAY - years, TODAY)

describe('agoLine', () => {
  it('says today for today and a few days around it', () => {
    expect(agoBy(0)).toBe('today')
    expect(agoBy(0.02)).toBe('today')
    expect(agoBy(-0.02)).toBe('today')
  })

  it('says a month ago from about eleven days to a month and a half', () => {
    expect(agoBy(0.04)).toBe('a month ago')
    expect(agoBy(MONTH)).toBe('a month ago')
    expect(agoBy(1.4 * MONTH)).toBe('a month ago')
  })

  it('counts months just over a month and under a year', () => {
    expect(agoBy(1.6 * MONTH)).toBe('2 months ago')
    expect(agoBy(5 * MONTH)).toBe('5 months ago')
    expect(agoBy(11 * MONTH)).toBe('11 months ago')
  })

  it('never says 12 months, but a year', () => {
    expect(agoBy(11.6 * MONTH)).toBe('a year ago')
    expect(agoBy(12 * MONTH)).toBe('a year ago')
    expect(agoBy(13 * MONTH)).toBe('a year ago')
  })

  it('rounds to the nearest year after the first', () => {
    expect(agoBy(1.4)).toBe('a year ago')
    expect(agoBy(1.6)).toBe('2 years ago')
    expect(agoBy(3)).toBe('3 years ago')
    expect(agoBy(10.2)).toBe('10 years ago')
  })

  it('says still to come for a date past today', () => {
    expect(agoBy(-0.04)).toBe('still to come')
    expect(agoBy(-1)).toBe('still to come')
  })
})
