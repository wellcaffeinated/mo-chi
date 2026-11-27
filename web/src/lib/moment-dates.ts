// Timeline-specific date pieces. Display strings come from the server's render/dates.ts so
// the web app and Claude describe dates the same way.
import { parsePartialDate } from '../../../src/services/dates.ts'

export { displayDate, displaySpan } from '../../../src/render/dates.ts'

const MONTH_ABBREVIATIONS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

export interface DateColumn {
  /** Big number on the left of a timeline row; empty for month- or year-only dates. */
  day: string
  /** Small label under it: 'MAR', or the year for year-only dates. */
  label: string
}

export function dateColumn(occurredOn: string): DateColumn {
  const parsed = parsePartialDate(occurredOn)
  if (!parsed) return { day: '', label: occurredOn }
  const month = parsed.month ? (MONTH_ABBREVIATIONS[parsed.month - 1] ?? '') : ''
  if (parsed.day) return { day: String(parsed.day), label: month.toUpperCase() }
  if (month) return { day: '', label: month.toUpperCase() }
  return { day: '', label: String(parsed.year) }
}

export function yearOf(occurredOn: string): string {
  return occurredOn.slice(0, 4)
}

/** "11 years ago", "this year", from whole calendar years. */
export function yearsAgo(occurredOn: string, today: Date): string {
  const years = today.getFullYear() - Number(yearOf(occurredOn))
  if (years <= 0) return 'this year'
  return years === 1 ? 'a year ago' : `${years} years ago`
}
