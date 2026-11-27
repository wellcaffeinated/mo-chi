import { describe, expect, it } from 'vitest'
import { authorName, durationDays, durationLabel } from './moment-facts.ts'

describe('durationDays', () => {
  it('counts both end days', () => {
    expect(durationDays('2019-03-14', '2019-03-16')).toBe(3)
    expect(durationDays('2019-02-28', '2019-03-01')).toBe(2)
  })
  it('is null without a full date pair', () => {
    expect(durationDays('2019-03-14', null)).toBeNull()
    expect(durationDays('2019-03', '2019-04')).toBeNull()
    expect(durationDays('2019-03-14', '2019-03-10')).toBeNull()
  })
})

describe('durationLabel', () => {
  it('pluralises', () => {
    expect(durationLabel(1)).toBe('1 day')
    expect(durationLabel(3)).toBe('3 days')
  })
})

describe('authorName', () => {
  it('uses the part before the @', () => {
    expect(authorName('jasper@example.com')).toBe('Jasper')
    expect(authorName('robin')).toBe('Robin')
  })
})
