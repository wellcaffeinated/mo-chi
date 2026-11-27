import { describe, expect, it } from 'vitest'
import type { MomentView } from './api.ts'
import {
  blankForm,
  formFromMoment,
  formToNewInput,
  formToUpdateInput,
  localToday,
  toFullDate,
  trimDate,
} from './moment-form.ts'

const tag = (name: string) => ({ name }) as MomentView['people'][number]

const stored = {
  id: 'm1',
  title: 'Ramen night',
  occurredOn: '2024-03',
  endsOn: null,
  note: 'so good',
  mood: 4,
  highlight: false,
  people: [tag('Maya')],
  places: [],
  themes: [tag('food')],
  photos: [],
} as unknown as MomentView

describe('dates', () => {
  it('uses local time for today', () => {
    expect(localToday(new Date(2025, 0, 5, 23, 59))).toBe('2025-01-05')
  })

  it('expands and trims partial dates', () => {
    expect(toFullDate('2024')).toBe('2024-01-01')
    expect(toFullDate('2024-03')).toBe('2024-03-01')
    expect(toFullDate('2024-03-09')).toBe('2024-03-09')
    expect(trimDate('2024-03-09', 'year')).toBe('2024')
    expect(trimDate('2024-03-09', 'month')).toBe('2024-03')
    expect(trimDate('2024-03-09', 'day')).toBe('2024-03-09')
  })
})

describe('formToNewInput', () => {
  it('drops empty fields and trims', () => {
    const form = { ...blankForm(new Date(2025, 5, 1)), title: '  Picnic  ', note: '   ' }
    expect(formToNewInput(form)).toEqual({ title: 'Picnic', date: '2025-06-01' })
  })

  it('keeps precision, end date, mood, tags and highlight', () => {
    const form = {
      ...blankForm(new Date(2025, 5, 1)),
      title: 'Trip',
      precision: 'month' as const,
      endDate: '2025-07-20',
      mood: 5,
      people: [' Sam ', 'Sam', ''],
      themes: ['travel'],
      highlight: true,
      note: 'hello',
    }
    expect(formToNewInput(form)).toEqual({
      title: 'Trip',
      date: '2025-06',
      endsOn: '2025-07',
      note: 'hello',
      mood: 5,
      highlight: true,
      people: ['Sam'],
      themes: ['travel'],
    })
  })
})

describe('formToUpdateInput', () => {
  it('sends only tag lists when nothing changed', () => {
    expect(formToUpdateInput(formFromMoment(stored), stored)).toEqual({
      people: ['Maya'],
      places: [],
      themes: ['food'],
    })
  })

  it('sends changed fields, and null to clear', () => {
    const form = { ...formFromMoment(stored), title: 'Ramen!', mood: null, endDate: '2024-03-05' }
    expect(formToUpdateInput(form, stored)).toMatchObject({
      title: 'Ramen!',
      mood: null,
      endsOn: '2024-03',
    })
    const cleared = { ...formFromMoment({ ...stored, endsOn: '2024-04' }), endDate: null }
    expect(formToUpdateInput(cleared, { ...stored, endsOn: '2024-04' }).endsOn).toBeNull()
  })
})
