// Form state for the add/edit screen, and its mapping to the API's input shapes.
import type { MomentUpdateInput, NewMomentInput } from '../../../src/contracts.ts'
import type { DatePrecision } from '../../../src/services/dates.ts'
import { parsePartialDate } from '../../../src/services/dates.ts'
import type { MomentView } from './api.ts'

export const DATE_PRECISIONS = ['year', 'month', 'day'] as const satisfies DatePrecision[]

const DATE_LENGTH = { year: 4, month: 7, day: 10 } as const satisfies Record<DatePrecision, number>

export interface MomentFormState {
  title: string
  /** Always a full YYYY-MM-DD; `precision` decides how much of it is kept. */
  date: string
  precision: DatePrecision
  /** A place name, or '' for none. */
  place: string
  people: string[]
  moods: string[]
  tags: string[]
  highlight: boolean
  note: string
}

export function localToday(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

export function blankForm(now: Date): MomentFormState {
  return {
    title: '',
    date: localToday(now),
    precision: 'day',
    place: '',
    people: [],
    moods: [],
    tags: [],
    highlight: false,
    note: '',
  }
}

/** 'YYYY' and 'YYYY-MM' become the first day of that year or month. */
export function toFullDate(partial: string): string {
  const FirstOfYearAndMonth = '0000-01-01'
  return partial + FirstOfYearAndMonth.slice(partial.length)
}

export function trimDate(fullDate: string, precision: DatePrecision): string {
  return fullDate.slice(0, DATE_LENGTH[precision])
}

export function formFromMoment(moment: MomentView): MomentFormState {
  const precision = parsePartialDate(moment.occurredOn)?.precision ?? 'day'
  return {
    title: moment.title,
    date: toFullDate(moment.occurredOn),
    precision,
    place: moment.place?.name ?? '',
    people: names(moment.people),
    moods: names(moment.moods),
    tags: names(moment.tags),
    highlight: moment.highlight,
    note: moment.note,
  }
}

function names(items: { name: string }[]): string[] {
  return items.map((item) => item.name)
}

function cleanNames(names: string[]): string[] {
  const trimmed = names.map((name) => name.trim()).filter(Boolean)
  return [...new Set(trimmed)]
}

function emptyToUndefined(text: string): string | undefined {
  const trimmed = text.trim()
  return trimmed === '' ? undefined : trimmed
}

export function formToNewInput(form: MomentFormState): NewMomentInput {
  const place = emptyToUndefined(form.place)
  const people = cleanNames(form.people)
  const moods = cleanNames(form.moods)
  const tags = cleanNames(form.tags)
  return {
    title: form.title.trim(),
    date: trimDate(form.date, form.precision),
    ...(emptyToUndefined(form.note) ? { note: form.note } : {}),
    ...(form.highlight ? { highlight: true } : {}),
    ...(place ? { place } : {}),
    ...(people.length ? { people } : {}),
    ...(moods.length ? { moods } : {}),
    ...(tags.length ? { tags } : {}),
  }
}

/** Only the fields that differ from the stored moment, plus the name lists (which replace). */
export function formToUpdateInput(form: MomentFormState, original: MomentView): MomentUpdateInput {
  const input: MomentUpdateInput = {
    people: cleanNames(form.people),
    moods: cleanNames(form.moods),
    tags: cleanNames(form.tags),
  }
  const title = form.title.trim()
  const date = trimDate(form.date, form.precision)
  const place = emptyToUndefined(form.place) ?? null
  if (title !== original.title) input.title = title
  if (date !== original.occurredOn) input.date = date
  if (place !== (original.place?.name ?? null)) input.place = place
  if (form.note !== original.note) input.note = form.note
  if (form.highlight !== original.highlight) input.highlight = form.highlight
  return input
}
