// How long ago the middle of the screen is, in words, under the season line. Ported from
// sketch X's `agoLine` (docs/sketches/x-shop-windows.html), with the edges tidied: the sketch
// said "12 months ago" just under a year, and had no wording for a date after today.

const MONTHS_PER_YEAR = 12
/** Within about eleven days of today it just says "today". */
const TODAY_WITHIN_YEARS = 0.03
const STILL_TO_COME = 'still to come'

/**
 * "today", "a month ago", "5 months ago", "a year ago", "3 years ago", or "still to come" for
 * a date past today (the journey's curtain stretch). Both are decimal years.
 */
export function agoLine(middleYear: number, today: number): string {
  const years = today - middleYear
  if (years < -TODAY_WITHIN_YEARS) return STILL_TO_COME
  if (years < TODAY_WITHIN_YEARS) return 'today'
  const months = Math.round(years * MONTHS_PER_YEAR)
  if (months <= 1) return 'a month ago'
  if (months < MONTHS_PER_YEAR) return `${months} months ago`
  const wholeYears = Math.round(years)
  if (wholeYears <= 1) return 'a year ago'
  return `${wholeYears} years ago`
}
