import { describe, expect, it } from 'vitest'
import { readoutLines } from './readout-lines.ts'

describe('readoutLines', () => {
  it('gives the journey the season line and how long ago it is', () => {
    expect(
      readoutLines({ view: 'journey', middleYear: 2026.9, today: 2026.9, mochiCount: 190 }),
    ).toEqual({
      title: 'Late autumn, 2026',
      detail: 'today',
    })
    expect(
      readoutLines({ view: 'journey', middleYear: 2023.9, today: 2026.9, mochiCount: 190 }).detail,
    ).toBe('3 years ago')
  })

  it('gives the baskets a title and the count', () => {
    expect(
      readoutLines({ view: 'baskets', middleYear: 2020, today: 2026.9, mochiCount: 190 }),
    ).toEqual({
      title: 'The shop wall',
      detail: '190 mochi in all',
    })
  })
})
