import { describe, expect, it } from 'vitest'
import { colourFill, moodColours, NO_VALENCE_COLOUR, valenceColour } from './mood-colours.ts'

describe('valenceColour', () => {
  it('uses a stop exactly when the valence sits on one', () => {
    expect(valenceColour(-5)).toBe('var(--valence-colour-minus-5)')
    expect(valenceColour(0)).toBe('var(--valence-colour-0)')
  })

  it('blends between the two nearest stops', () => {
    expect(valenceColour(1)).toBe(
      'color-mix(in oklch, var(--valence-colour-0) 60%, var(--valence-colour-plus-2-5))',
    )
  })

  it('clamps outside the scale and has a colour for no valence', () => {
    expect(valenceColour(9)).toBe('var(--valence-colour-plus-5)')
    expect(valenceColour(null)).toBe(NO_VALENCE_COLOUR)
  })
})

describe('moodColours', () => {
  it('orders by valence, moods without one last', () => {
    expect(moodColours([{ valence: 5 }, { valence: null }, { valence: -5 }])).toEqual([
      'var(--valence-colour-minus-5)',
      'var(--valence-colour-plus-5)',
      NO_VALENCE_COLOUR,
    ])
  })

  it('prefers a colour the user picked', () => {
    expect(moodColours([{ valence: 5, colour: '#123456' }])).toEqual(['#123456'])
  })

  it('gives the no-valence colour for no moods', () => {
    expect(moodColours([])).toEqual([NO_VALENCE_COLOUR])
  })
})

describe('colourFill', () => {
  it('fills solid with a single colour', () => {
    expect(colourFill(['red'])).toBe('linear-gradient(in oklab 105deg, red 0% 100%)')
  })

  it('gives each colour its own band with a blend between', () => {
    expect(colourFill(['red', 'blue'])).toBe(
      'linear-gradient(in oklab 105deg, red 0% 35%, blue 65% 100%)',
    )
  })
})
