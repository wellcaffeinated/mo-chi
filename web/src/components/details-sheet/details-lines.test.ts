import { describe, expect, it } from 'vitest'
import { agoLine, chipsOf, noteNeedsMore, photoSwatches, spokenDate } from './details-lines.ts'

const TODAY = new Date(2026, 10, 29)

describe('spokenDate', () => {
  it('says a day in full, with its weekday', () => {
    expect(spokenDate('2026-02-14')).toBe('Saturday 14 February 2026')
  })
  it('says a month or a year as recorded', () => {
    expect(spokenDate('2019-03')).toBe('March 2019')
    expect(spokenDate('2019')).toBe('2019')
  })
  it('hands back what it cannot read', () => {
    expect(spokenDate('someday')).toBe('someday')
  })
})

describe('agoLine', () => {
  it('counts days, weeks, months and years for a day', () => {
    expect(agoLine('2026-11-29', TODAY)).toBe('today')
    expect(agoLine('2026-11-28', TODAY)).toBe('yesterday')
    expect(agoLine('2026-11-24', TODAY)).toBe('5 days ago')
    expect(agoLine('2026-11-08', TODAY)).toBe('3 weeks ago')
    expect(agoLine('2026-08-29', TODAY)).toBe('3 months ago')
    expect(agoLine('2023-02-14', TODAY)).toBe('3 years ago')
    expect(agoLine('2025-10-01', TODAY)).toBe('a year ago')
  })
  it('counts months and years for imprecise dates', () => {
    expect(agoLine('2026-11', TODAY)).toBe('this month')
    expect(agoLine('2026-09', TODAY)).toBe('2 months ago')
    expect(agoLine('2019-03', TODAY)).toBe('7 years ago')
    expect(agoLine('2019', TODAY)).toBe('7 years ago')
    expect(agoLine('2026', TODAY)).toBe('this year')
  })
  it('says so for the future', () => {
    expect(agoLine('2027-01-01', TODAY)).toBe('still to come')
  })
})

describe('chipsOf', () => {
  it('puts people first, then the place, then the tags with their #', () => {
    expect(chipsOf({ people: ['Ngozi'], place: 'Halifax', tags: ['school'] })).toEqual([
      { kind: 'person', text: 'Ngozi' },
      { kind: 'place', text: 'Halifax' },
      { kind: 'tag', text: '#school' },
    ])
  })
  it('leaves out a missing place', () => {
    expect(chipsOf({ people: [], place: null, tags: [] })).toEqual([])
  })
})

describe('noteNeedsMore', () => {
  it('is false for a short note and true for a long or many-lined one', () => {
    expect(noteNeedsMore('')).toBe(false)
    expect(noteNeedsMore('A short note.')).toBe(false)
    expect(noteNeedsMore('x'.repeat(400))).toBe(true)
    expect(noteNeedsMore('a\nb\nc\nd\ne')).toBe(true)
    expect(noteNeedsMore('a\n\n\n\nb')).toBe(false)
  })
})

describe('photoSwatches', () => {
  const moment = {
    id: 'demo-3',
    photos: [{ caption: 'one' }, { caption: '' }, { caption: 'three', url: '/p.jpg' }],
  }
  it('is stable for a moment and varies between photos', () => {
    const first = photoSwatches(moment)
    expect(photoSwatches(moment)).toEqual(first)
    expect(first.map((swatch) => swatch.caption)).toEqual(['one', '', 'three'])
    expect(first[2]?.url).toBe('/p.jpg')
    expect(new Set(first.map((swatch) => swatch.hue)).size).toBeGreaterThan(1)
    for (const swatch of first) expect(swatch.hue).toBeGreaterThanOrEqual(0)
  })
})
