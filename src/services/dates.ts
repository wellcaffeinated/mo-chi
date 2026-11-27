import { InputError } from '../errors.ts'
import type { PartialDate } from '../model.ts'

const PARTIAL_DATE_PATTERN = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/

export type DatePrecision = 'year' | 'month' | 'day'

export interface ParsedDate {
  year: number
  month: number | null
  day: number | null
  precision: DatePrecision
}

export function parsePartialDate(value: string): ParsedDate | null {
  const match = PARTIAL_DATE_PATTERN.exec(value)
  if (!match) return null
  const [, yearText, monthText, dayText] = match
  const year = Number(yearText)
  const month = monthText ? Number(monthText) : null
  const day = dayText ? Number(dayText) : null
  if (month !== null && (month < 1 || month > 12)) return null
  if (day !== null && month !== null && !isRealDay(year, month, day)) return null
  return { year, month, day, precision: day ? 'day' : month ? 'month' : 'year' }
}

function isRealDay(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

export function assertPartialDate(value: string, field: string): PartialDate {
  if (parsePartialDate(value)) return value
  throw new InputError(
    `${field} "${value}" is not a date. Use YYYY, YYYY-MM or YYYY-MM-DD, with only the precision you know.`,
  )
}

/** True when `endsOn` is not before `occurredOn`, comparing at the coarser precision. */
export function isOrderedSpan(occurredOn: PartialDate, endsOn: PartialDate): boolean {
  const length = Math.min(occurredOn.length, endsOn.length)
  return endsOn.slice(0, length) >= occurredOn.slice(0, length)
}
