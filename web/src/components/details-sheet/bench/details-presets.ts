// The bench's presets: modified copies of a demo moment, to try the sheet with a short note, a
// long one, ten photos and so on. Each preset only sets part of the variation, so they combine.
import type { SheetMoment } from '../details-lines.ts'

export interface Variation {
  note: 'demo' | 'short' | 'long' | 'none'
  /** null keeps the moment's own photos. */
  photoCount: number | null
  manyPeople: boolean
  noPlace: boolean
  highlight: boolean | null
  impreciseDate: 'demo' | 'month' | 'year'
}

export const NO_VARIATION: Variation = {
  note: 'demo',
  photoCount: null,
  manyPeople: false,
  noPlace: false,
  highlight: null,
  impreciseDate: 'demo',
}

export const PRESETS = [
  { name: 'short note', change: { note: 'short' } },
  { name: 'long note', change: { note: 'long' } },
  { name: 'no note', change: { note: 'none' } },
  { name: 'no photos', change: { photoCount: 0 } },
  { name: '1 photo', change: { photoCount: 1 } },
  { name: '3 photos', change: { photoCount: 3 } },
  { name: '10 photos', change: { photoCount: 10 } },
  { name: 'many people', change: { manyPeople: true } },
  { name: 'no place', change: { noPlace: true } },
  { name: 'highlighted', change: { highlight: true } },
  { name: 'imprecise date (month)', change: { impreciseDate: 'month' } },
  { name: 'imprecise date (year)', change: { impreciseDate: 'year' } },
] as const satisfies readonly { name: string; change: Partial<Variation> }[]

const SHORT_NOTE = 'A quiet one.'
const LONG_NOTE_PARAGRAPH =
  'We walked the whole way along the water, stopping twice for tea, and talked about **everything** and nothing. By the time we got home the light had gone orange.'
const LONG_NOTE = [LONG_NOTE_PARAGRAPH, LONG_NOTE_PARAGRAPH, '- a list item\n- and another'].join(
  '\n\n',
)
const EXTRA_PEOPLE = [
  'Ngozi Okafor',
  'Chidi Okafor',
  'Mum',
  'Dad',
  'Auntie Bisi',
  'Tomás',
  'Priya',
  'Jun',
]

/** The moment with the variation applied. Never changes the moment given. */
export function varied(moment: SheetMoment, variation: Variation): SheetMoment {
  return {
    ...moment,
    note: noteFor(moment.note, variation.note),
    date: dateFor(moment.date, variation.impreciseDate),
    photos: photosFor(moment, variation.photoCount),
    people: variation.manyPeople
      ? [...new Set([...moment.people, ...EXTRA_PEOPLE])]
      : moment.people,
    place: variation.noPlace ? null : moment.place,
    highlight: variation.highlight ?? moment.highlight,
  }
}

function noteFor(note: string, mode: Variation['note']): string {
  if (mode === 'short') return SHORT_NOTE
  if (mode === 'long') return LONG_NOTE
  if (mode === 'none') return ''
  return note
}

function dateFor(date: string, precision: Variation['impreciseDate']): string {
  if (precision === 'month') return date.slice(0, 7)
  if (precision === 'year') return date.slice(0, 4)
  return date
}

function photosFor(moment: SheetMoment, count: number | null): SheetMoment['photos'] {
  if (count === null) return moment.photos
  return Array.from({ length: count }, (_photo, index) => ({
    caption: moment.photos[index]?.caption ?? (index % 3 === 2 ? '' : `Photo ${index + 1}`),
  }))
}
