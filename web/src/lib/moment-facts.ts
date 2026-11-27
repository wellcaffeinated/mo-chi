// Small facts the detail page derives from a moment.
const FULL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const MILLISECONDS_PER_DAY = 1000 * 60 * 60 * 24

function dayNumber(fullDate: string): number | null {
  const match = FULL_DATE.exec(fullDate)
  if (!match) return null
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / MILLISECONDS_PER_DAY
}

/** Days a moment lasted, counting both end days; null unless both dates are full dates. */
export function durationDays(occurredOn: string, endsOn: string | null): number | null {
  if (endsOn === null) return null
  const start = dayNumber(occurredOn)
  const end = dayNumber(endsOn)
  if (start === null || end === null || end < start) return null
  return end - start + 1
}

export function durationLabel(days: number): string {
  return days === 1 ? '1 day' : `${days} days`
}

/** "robin@example.com" -> "Robin"; an author without an @ is used as it is. */
export function authorName(author: string): string {
  const name = author.split('@')[0] ?? author
  return name.charAt(0).toUpperCase() + name.slice(1)
}
