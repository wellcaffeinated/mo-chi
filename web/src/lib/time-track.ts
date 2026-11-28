// Time laid out along the shop: one fixed width per year, left is the past, right is today.
// Time is never compressed, so a quiet year is a full year of empty glass (design brief,
// "Subtleties"). Imprecise dates sit in the middle of their month or year.
import { parsePartialDate } from '../../../src/services/dates.ts'

const MONTHS_PER_YEAR = 12
const MIDDLE = 0.5

/** A date as a year with a fraction: "2019-07-01" is about 2019.5. */
export function decimalYear(date: string): number {
  const parsed = parsePartialDate(date)
  if (!parsed) throw new Error(`Not a date: "${date}"`)
  if (parsed.month === null) return parsed.year + MIDDLE
  const monthStart = (parsed.month - 1) / MONTHS_PER_YEAR
  if (parsed.day === null) return parsed.year + monthStart + MIDDLE / MONTHS_PER_YEAR
  const daysInMonth = new Date(Date.UTC(parsed.year, parsed.month, 0)).getUTCDate()
  const intoMonth = (parsed.day - MIDDLE) / daysInMonth
  return parsed.year + monthStart + intoMonth / MONTHS_PER_YEAR
}

/** A local calendar day (such as today) as a decimal year. */
export function decimalYearOf(date: Date): number {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return decimalYear(`${date.getFullYear()}-${month}-${day}`)
}

export interface TimeTrack {
  /** Where a decimal year sits along the track, in pixels from its left end. */
  xOf: (year: number) => number
  /** The decimal year at a point along the track. */
  yearAt: (x: number) => number
  firstYear: number
  todayX: number
  /** The whole track: blank silk, the years, today, then "still to come". */
  width: number
  /** One gold post at the start of every year, from the first to this one. */
  yearPosts: readonly { year: number; x: number }[]
}

export function createTimeTrack(options: {
  firstYear: number
  today: number
  yearWidth: number
  /** Blank silk before the first year. */
  leadIn: number
  /** Blank silk after today. */
  stillToCome: number
}): TimeTrack {
  const { firstYear, today, yearWidth, leadIn, stillToCome } = options
  const xOf = (year: number) => leadIn + (year - firstYear) * yearWidth
  const yearAt = (x: number) => firstYear + (x - leadIn) / yearWidth
  const todayX = xOf(today)
  const yearCount = Math.floor(today) - firstYear + 1
  const yearPosts = Array.from({ length: yearCount }, (_slot, index) => {
    const year = firstYear + index
    return { year, x: xOf(year) }
  })
  return { xOf, yearAt, firstYear, todayX, width: todayX + stillToCome, yearPosts }
}
