import { describe, expect, it } from 'vitest'
import {
  blankDraft,
  draftToDemoMoment,
  draftToNewMoment,
  feltMoods,
  hasChanges,
  problemsWith,
  withPrecision,
} from './mochi-draft.ts'

const TODAY = new Date(2026, 10, 29)

describe('blankDraft', () => {
  it('starts today with nothing else', () => {
    expect(blankDraft(TODAY)).toEqual({
      title: '',
      date: '2026-11-29',
      moods: [],
      people: [],
      place: '',
      tags: [],
      note: '',
    })
  })
})

describe('draftToNewMoment', () => {
  it('leaves out everything that is empty', () => {
    const input = draftToNewMoment({ ...blankDraft(TODAY), title: '  Ramen  ', note: '  \n ' })
    expect(input).toEqual({ title: 'Ramen', date: '2026-11-29' })
  })

  it('trims, drops blanks and repeats, and keeps the date precision', () => {
    const input = draftToNewMoment({
      title: 'Back home',
      date: '2019-03',
      moods: [' happy ', 'happy', ''],
      people: ['Sam', ' Sam '],
      place: ' Lisbon ',
      tags: ['trip'],
      note: ' a note ',
    })
    expect(input).toEqual({
      title: 'Back home',
      date: '2019-03',
      note: 'a note',
      place: 'Lisbon',
      people: ['Sam'],
      moods: ['happy'],
      tags: ['trip'],
    })
  })
})

describe('draftToDemoMoment', () => {
  it('gives each mood its valence, or none for a new one', () => {
    const moment = draftToDemoMoment(
      { ...blankDraft(TODAY), title: 'x', moods: ['happy', 'wistful'], place: 'Park' },
      { id: 'new-1', valenceOf: (name) => (name === 'happy' ? 4 : null) },
    )
    expect(moment).toEqual({
      id: 'new-1',
      title: 'x',
      date: '2026-11-29',
      moods: [
        { name: 'happy', valence: 4 },
        { name: 'wistful', valence: null },
      ],
      tags: [],
      people: [],
      place: 'Park',
      note: '',
      photos: [],
      highlight: false,
    })
  })
})

describe('problemsWith', () => {
  it('needs a title', () => {
    const problems = problemsWith({ ...blankDraft(TODAY), title: '   ' }, TODAY)
    expect(problems.map((problem) => problem.field)).toEqual(['title'])
  })

  it('accepts today, a past month and a past year', () => {
    for (const date of ['2026-11-29', '2019-03', '2019', '2026-11', '2026']) {
      expect(problemsWith({ ...blankDraft(TODAY), title: 'x', date }, TODAY)).toEqual([])
    }
  })

  it('refuses a day that has not come yet, and a date that is not one', () => {
    for (const date of ['2026-11-30', '2026-12', '2027', 'soon', '2026-02-30', '']) {
      const problems = problemsWith({ ...blankDraft(TODAY), title: 'x', date }, TODAY)
      expect(problems.map((problem) => problem.field)).toEqual(['date'])
    }
  })
})

describe('hasChanges', () => {
  const untouched = blankDraft(TODAY)

  it('is false for the slip as it opened, even with stray spaces', () => {
    expect(hasChanges({ ...untouched, title: '  ', place: ' ' }, untouched)).toBe(false)
  })

  it('is true once anything is typed or picked', () => {
    expect(hasChanges({ ...untouched, title: 'x' }, untouched)).toBe(true)
    expect(hasChanges({ ...untouched, moods: ['happy'] }, untouched)).toBe(true)
    expect(hasChanges({ ...untouched, date: '2019' }, untouched)).toBe(true)
  })

  it('compares with a prefilled slip, not a blank one', () => {
    const prefilled = { ...untouched, title: 'Ramen' }
    expect(hasChanges(prefilled, prefilled)).toBe(false)
    expect(hasChanges({ ...prefilled, note: 'so good' }, prefilled)).toBe(true)
  })
})

describe('withPrecision', () => {
  it('trims to a coarser precision', () => {
    expect(withPrecision('2019-03-05', 'month', TODAY)).toBe('2019-03')
    expect(withPrecision('2019-03-05', 'year', TODAY)).toBe('2019')
    expect(withPrecision('2019-03', 'year', TODAY)).toBe('2019')
  })

  it('goes finer to today when today is inside the date, else to the first', () => {
    expect(withPrecision('2026-11', 'day', TODAY)).toBe('2026-11-29')
    expect(withPrecision('2026', 'day', TODAY)).toBe('2026-11-29')
    expect(withPrecision('2019-03', 'day', TODAY)).toBe('2019-03-01')
    expect(withPrecision('2019', 'month', TODAY)).toBe('2019-01')
  })

  it('leaves the same precision alone', () => {
    expect(withPrecision('2019-03-05', 'day', TODAY)).toBe('2019-03-05')
  })
})

describe('feltMoods', () => {
  it('reads each chosen mood once', () => {
    const valences: Record<string, number> = { happy: 4, sad: -3 }
    expect(feltMoods(['happy', 'happy', ' sad '], (name) => valences[name] ?? null)).toEqual([
      { valence: 4 },
      { valence: -3 },
    ])
  })
})
