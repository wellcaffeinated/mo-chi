// Display forms of partial dates (plan section 5): "2019", "March 2019", "Thu 14 Mar 2019".
import type { PartialDate } from '../model.ts'
import { parsePartialDate } from '../services/dates.ts'

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const

const WEEKDAY_ABBREVIATIONS = WEEKDAY_NAMES.map((name) => name.slice(0, 3))

export function displayDate(value: PartialDate): string {
  const parsed = parsePartialDate(value)
  if (!parsed) return value
  const { year, month, day } = parsed
  if (month === null) return String(year)
  const monthName = MONTH_NAMES[month - 1] ?? ''
  if (day === null) return `${monthName} ${year}`
  const weekday = WEEKDAY_ABBREVIATIONS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]
  return `${weekday} ${day} ${monthName.slice(0, 3)} ${year}`
}
