import { describe, expect, it } from 'vitest'
import { authorName } from './moment-facts.ts'

describe('authorName', () => {
  it('uses the part before the @', () => {
    expect(authorName('jasper@example.com')).toBe('Jasper')
    expect(authorName('robin')).toBe('Robin')
  })
})
