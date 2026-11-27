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
  /** Full YYYY-MM-DD too, or null when there is no end date. */
  endDate: string | null
  mood: number | null
  people: string[]
  places: string[]
  themes: string[]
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
    endDate: null,
    mood: null,
    people: [],
    places: [],
    themes: [],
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
    endDate: moment.endsOn ? toFullDate(moment.endsOn) : null,
    mood: moment.mood,
    people: moment.people.map((tag) => tag.name),
    places: moment.places.map((tag) => tag.name),
    themes: moment.themes.map((tag) => tag.name),
    highlight: moment.highlight,
    note: moment.note,
  }
}

function cleanNames(names: string[]): string[] {
  const trimmed = names.map((name) => name.trim()).filter(Boolean)
  return [...new Set(trimmed)]
}

function emptyToUndefined(text: string): string | undefined {
  const trimmed = text.trim()
  return trimmed === '' ? undefined : trimmed
}

function dateFields(form: MomentFormState) {
  return {
    date: trimDate(form.date, form.precision),
    endsOn: form.endDate ? trimDate(form.endDate, form.precision) : null,
  }
}

export function formToNewInput(form: MomentFormState): NewMomentInput {
  const { date, endsOn } = dateFields(form)
  const people = cleanNames(form.people)
  const places = cleanNames(form.places)
  const themes = cleanNames(form.themes)
  return {
    title: form.title.trim(),
    date,
    ...(endsOn ? { endsOn } : {}),
    ...(emptyToUndefined(form.note) ? { note: form.note } : {}),
    ...(form.mood ? { mood: form.mood } : {}),
    ...(form.highlight ? { highlight: true } : {}),
    ...(people.length ? { people } : {}),
    ...(places.length ? { places } : {}),
    ...(themes.length ? { themes } : {}),
  }
}

/** Only the fields that differ from the stored moment, plus the tag lists (which replace). */
export function formToUpdateInput(form: MomentFormState, original: MomentView): MomentUpdateInput {
  const { date, endsOn } = dateFields(form)
  const input: MomentUpdateInput = {
    people: cleanNames(form.people),
    places: cleanNames(form.places),
    themes: cleanNames(form.themes),
  }
  const title = form.title.trim()
  if (title !== original.title) input.title = title
  if (date !== original.occurredOn) input.date = date
  if (endsOn !== original.endsOn) input.endsOn = endsOn
  if (form.note !== original.note) input.note = form.note
  if (form.mood !== original.mood) input.mood = form.mood
  if (form.highlight !== original.highlight) input.highlight = form.highlight
  return input
}
