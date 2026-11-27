import { describe, expect, it } from 'vitest'
import { BARE_MOMENT, mood, person, place, tag } from '../../../test/names.ts'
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

const stored: MomentView = {
  ...BARE_MOMENT,
  id: 'm1',
  title: 'Ramen night',
  occurredOn: '2024-03',
  note: 'so good',
  place: place('Kinton'),
  people: [person('Maya')],
  moods: [mood('happy', 4)],
  tags: [tag('food')],
}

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

  it('keeps precision, place, people, moods, tags and highlight', () => {
    const form = {
      ...blankForm(new Date(2025, 5, 1)),
      title: 'Trip',
      precision: 'month' as const,
      place: ' Halifax ',
      people: [' Sam ', 'Sam', ''],
      moods: ['excited', 'tired'],
      tags: ['travel'],
      highlight: true,
      note: 'hello',
    }
    expect(formToNewInput(form)).toEqual({
      title: 'Trip',
      date: '2025-06',
      note: 'hello',
      highlight: true,
      place: 'Halifax',
      people: ['Sam'],
      moods: ['excited', 'tired'],
      tags: ['travel'],
    })
  })
})

describe('formToUpdateInput', () => {
  it('sends only the name lists when nothing changed', () => {
    expect(formToUpdateInput(formFromMoment(stored), stored)).toEqual({
      people: ['Maya'],
      moods: ['happy'],
      tags: ['food'],
    })
  })

  it('sends changed fields, and null to clear the place', () => {
    const form = { ...formFromMoment(stored), title: 'Ramen!', place: 'Ramen Isshin' }
    expect(formToUpdateInput(form, stored)).toMatchObject({
      title: 'Ramen!',
      place: 'Ramen Isshin',
    })
    const cleared = { ...formFromMoment(stored), place: '  ' }
    expect(formToUpdateInput(cleared, stored).place).toBeNull()
  })
})
