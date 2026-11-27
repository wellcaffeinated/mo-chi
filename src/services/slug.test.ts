import { describe, expect, it } from 'vitest'
import { slugify } from './slug.ts'

describe('slugify', () => {
  it('folds case, accents, spaces and punctuation', () => {
    expect(slugify('Maya')).toBe('maya')
    expect(slugify('Zoë Laurent')).toBe('zoe-laurent')
    expect(slugify("  Grandma's   cottage! ")).toBe('grandma-s-cottage')
    expect(slugify('Montréal')).toBe('montreal')
  })

  it('keeps letters from other scripts', () => {
    expect(slugify('東京 Tower')).toBe('東京-tower')
  })
})
