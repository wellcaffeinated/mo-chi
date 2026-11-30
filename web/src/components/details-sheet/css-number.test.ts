import { describe, expect, it } from 'vitest'
import { tokenNumber } from './css-number.ts'

describe('tokenNumber', () => {
  it('reads milliseconds as dev CSS writes them', () => {
    expect(tokenNumber('900ms', 0)).toBe(900)
    expect(tokenNumber(' 560ms', 0)).toBe(560)
  })

  it('scales up the seconds the minified build writes', () => {
    expect(tokenNumber('.9s', 0)).toBe(900)
    expect(tokenNumber('0.42s', 0)).toBe(420)
    expect(tokenNumber('2s', 0)).toBe(2000)
  })

  it('keeps lengths and angles as they are', () => {
    expect(tokenNumber('36px', 0)).toBe(36)
    expect(tokenNumber('2.5deg', 0)).toBe(2.5)
    expect(tokenNumber('-30px', 0)).toBe(-30)
  })

  it('falls back when the token is missing or not a plain number with a unit', () => {
    expect(tokenNumber('', 180)).toBe(180)
    expect(tokenNumber('var(--unseen)', 900)).toBe(900)
    expect(tokenNumber('4 2', 900)).toBe(900)
  })
})
