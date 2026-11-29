// The words and small decisions of the details sheet, kept out of the component so they can be
// tested: how a date is said, how long ago it was, the chips, and when a note needs "more".
import { parsePartialDate } from '../../../../src/services/dates.ts'
import type { FeltMood } from '../../lib/feeling.ts'
import { yearsAgo } from '../../lib/moment-dates.ts'
import { createSeededRandom, hashSeed } from '../../lib/seeded-random.ts'

/** What the sheet shows of a moment. The demo moments and, later, the API's moments fit it. */
export interface SheetMoment {
  id: string
  title: string
  /** A partial date: '2026-02-14', '2019-03' or '2019'. */
  date: string
  moods: readonly (FeltMood & { name: string })[]
  note: string
  photos: readonly { caption: string; url?: string }[]
  highlight: boolean
  people: readonly string[]
  place: string | null
  tags: readonly string[]
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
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
]
const MILLISECONDS_PER_DAY = 1000 * 60 * 60 * 24
const DAYS_PER_WEEK = 7
const DAYS_PER_MONTH = 30
const MONTHS_PER_YEAR = 12

/** "Saturday 14 February 2026", "March 2019" or "2019": as precisely as it was recorded. */
export function spokenDate(date: string): string {
  const parsed = parsePartialDate(date)
  if (!parsed) return date
  const { year, month, day } = parsed
  if (month === null) return String(year)
  const monthName = MONTH_NAMES[month - 1] ?? ''
  if (day === null) return `${monthName} ${year}`
  const weekday = WEEKDAY_NAMES[new Date(Date.UTC(year, month - 1, day)).getUTCDay()] ?? ''
  return `${weekday} ${day} ${monthName} ${year}`
}

/** "yesterday", "3 weeks ago", "3 years ago": as coarse as the date is precise. */
export function agoLine(date: string, today: Date): string {
  const parsed = parsePartialDate(date)
  if (!parsed) return ''
  const { year, month, day } = parsed
  if (month === null) return yearsAgo(date, today)
  if (day === null)
    return monthsAgoLine(
      (today.getFullYear() - year) * MONTHS_PER_YEAR + today.getMonth() + 1 - month,
    )
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  const days = Math.round((todayUtc - Date.UTC(year, month - 1, day)) / MILLISECONDS_PER_DAY)
  return daysAgoLine(days)
}

function daysAgoLine(days: number): string {
  if (days < 0) return 'still to come'
  if (days === 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < DAYS_PER_WEEK) return `${days} days ago`
  if (days < DAYS_PER_MONTH) return countAgo(Math.floor(days / DAYS_PER_WEEK), 'week')
  return monthsAgoLine(Math.floor(days / DAYS_PER_MONTH))
}

function monthsAgoLine(months: number): string {
  if (months < 0) return 'still to come'
  if (months === 0) return 'this month'
  if (months < MONTHS_PER_YEAR) return countAgo(months, 'month')
  return countAgo(Math.floor(months / MONTHS_PER_YEAR), 'year')
}

function countAgo(count: number, unit: 'week' | 'month' | 'year'): string {
  return count === 1 ? `a ${unit} ago` : `${count} ${unit}s ago`
}

export type ChipKind = 'person' | 'place' | 'tag'

export interface Chip {
  kind: ChipKind
  /** What is shown: tags carry their #. */
  text: string
}

/** People first, then the place, then the tags. */
export function chipsOf(moment: Pick<SheetMoment, 'people' | 'place' | 'tags'>): Chip[] {
  return [
    ...moment.people.map((text) => ({ kind: 'person', text }) satisfies Chip),
    ...(moment.place === null ? [] : [{ kind: 'place', text: moment.place } satisfies Chip]),
    ...moment.tags.map((tag) => ({ kind: 'tag', text: `#${tag}` }) satisfies Chip),
  ]
}

/** Past either limit, a note is clamped at first and offers "more". */
export const NOTE_LIMITS = { characters: 180, lines: 4 }

export function noteNeedsMore(note: string, limits = NOTE_LIMITS): boolean {
  if (note.length > limits.characters) return true
  return note.split('\n').filter((line) => line.trim() !== '').length > limits.lines
}

export interface PhotoSwatch {
  caption: string
  url: string | null
  /** A stable hue (0 to 360) for the placeholder swatch of a photo that has no picture here. */
  hue: number
}

/** Placeholder swatches seeded from the moment, so the same moment always gets the same ones. */
export function photoSwatches(moment: Pick<SheetMoment, 'id' | 'photos'>): PhotoSwatch[] {
  return moment.photos.map((photo, index) => ({
    caption: photo.caption,
    url: photo.url ?? null,
    hue: Math.round(createSeededRandom(hashSeed(`${moment.id}:${index}`))() * 360),
  }))
}
