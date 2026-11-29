// A moment's date in the words the add slip shows: "today", "yesterday", "Saturday 14 Feb",
// "March 2019", "2019". Dates are YYYY, YYYY-MM or YYYY-MM-DD (see lib/moment-dates.ts).
import { parsePartialDate } from '../../../../src/services/dates.ts'
import { localToday } from '../../lib/moment-form.ts'

const MONTH_NAMES = [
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
const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const

/** The local day `days` away from `from` (negative: earlier), as YYYY-MM-DD. */
export function dayFrom(from: Date, days: number): string {
  return localToday(new Date(from.getFullYear(), from.getMonth(), from.getDate() + days))
}

/**
 * "today", "yesterday", "Saturday 14 Feb" (with the year when it is not this year),
 * "March 2019" or "2019". A date that is not a date comes back as it is.
 */
export function whenInWords(date: string, today: Date): string {
  const parsed = parsePartialDate(date)
  if (!parsed) return date
  const { year, month, day } = parsed
  if (month === null) return String(year)
  const monthName = MONTH_NAMES[month - 1] ?? ''
  if (day === null) return `${monthName} ${year}`
  if (date === dayFrom(today, 0)) return 'today'
  if (date === dayFrom(today, -1)) return 'yesterday'
  const weekday = WEEKDAY_NAMES[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]
  const shortMonth = monthName.slice(0, 3)
  const yearSuffix = year === today.getFullYear() ? '' : ` ${year}`
  return `${weekday} ${day} ${shortMonth}${yearSuffix}`
}
