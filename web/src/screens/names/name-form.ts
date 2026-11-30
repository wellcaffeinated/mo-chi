// The edit form's values, the checks before sending, and what to send: only what changed.

import { VALENCE_MAX, VALENCE_MIN } from '../../../../src/model.ts'
import type { NameChanges } from '../../lib/api.ts'
import type { NameKindInfo } from './name-kinds.ts'

export const LATITUDE_LIMIT = 90
export const LONGITUDE_LIMIT = 180

/** The fields of any kind of name; each kind uses the ones it has. */
export interface NameFields {
  name: string
  emoji: string | null
  description?: string
  lat?: number | null
  lng?: number | null
  valence?: number | null
}

/** What the inputs hold. Coordinates stay text so half-typed numbers are not lost. */
export interface NameFormValues {
  name: string
  emoji: string
  description: string
  lat: string
  lng: string
  /** null is "no valence". */
  valence: number | null
}

export type FormField = keyof NameFormValues
export type FormProblems = Partial<Record<FormField, string>>

export function formFromName(fields: NameFields): NameFormValues {
  return {
    name: fields.name,
    emoji: fields.emoji ?? '',
    description: fields.description ?? '',
    lat: fields.lat?.toString() ?? '',
    lng: fields.lng?.toString() ?? '',
    valence: fields.valence ?? null,
  }
}

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

/** Characters as a person sees them: a flag or a family is one. */
export function visibleLength(text: string): number {
  return [...segmenter.segment(text)].length
}

/** The first character as a person sees it: the emoji box keeps only this. */
export function firstGrapheme(text: string): string {
  return [...segmenter.segment(text)][0]?.segment ?? ''
}

/** Empty or blank text is no number; anything else is parsed strictly. */
export function parseCoordinate(text: string): number | null {
  if (text.trim() === '') return null
  return Number(text)
}

export function checkForm(values: NameFormValues, info: NameKindInfo): FormProblems {
  const problems: FormProblems = {}
  if (values.name.trim() === '') problems.name = 'A name needs at least one letter or digit.'
  if (visibleLength(values.emoji.trim()) > 1) problems.emoji = 'Use one emoji, or leave it empty.'
  if (info.hasCoordinates) Object.assign(problems, checkCoordinates(values))
  if (info.hasValence) Object.assign(problems, checkValence(values.valence))
  return problems
}

function checkCoordinates(values: NameFormValues): FormProblems {
  const latBlank = values.lat.trim() === ''
  const lngBlank = values.lng.trim() === ''
  if (latBlank && lngBlank) return {}
  if (latBlank) return { lat: 'Give latitude and longitude together, or neither.' }
  if (lngBlank) return { lng: 'Give latitude and longitude together, or neither.' }
  return {
    ...rangeProblem('lat', parseCoordinate(values.lat), LATITUDE_LIMIT),
    ...rangeProblem('lng', parseCoordinate(values.lng), LONGITUDE_LIMIT),
  }
}

function rangeProblem(field: 'lat' | 'lng', value: number | null, limit: number): FormProblems {
  const label = field === 'lat' ? 'Latitude' : 'Longitude'
  if (value === null || !Number.isFinite(value)) return { [field]: `${label} must be a number.` }
  if (Math.abs(value) > limit) return { [field]: `${label} is between -${limit} and ${limit}.` }
  return {}
}

function checkValence(valence: number | null): FormProblems {
  if (valence === null) return {}
  const whole = Number.isInteger(valence)
  if (!whole || valence < VALENCE_MIN || valence > VALENCE_MAX) {
    return { valence: `Valence is a whole number from ${VALENCE_MIN} to +${VALENCE_MAX}.` }
  }
  return {}
}

/**
 * Only what differs from the saved name. Call it after `checkForm` passes. A tag's text is
 * lowercase, so a case-only edit of a tag is no change.
 */
export function changesFromForm(
  saved: NameFields,
  values: NameFormValues,
  info: NameKindInfo,
): NameChanges {
  const before = formFromName(saved)
  const changes: NameChanges = {}
  const newName = values.name.trim()
  if (newName !== before.name && !(info.kind === 'tag' && newName.toLowerCase() === before.name)) {
    changes.newName = newName
  }
  if (values.emoji.trim() !== before.emoji) changes.emoji = values.emoji.trim() || null
  if (info.hasDescription && values.description !== before.description) {
    changes.description = values.description
  }
  if (info.hasCoordinates && coordinatesChanged(before, values)) {
    // The server wants both or neither, so a change to one sends both.
    changes.lat = parseCoordinate(values.lat)
    changes.lng = parseCoordinate(values.lng)
  }
  if (info.hasValence && values.valence !== before.valence) changes.valence = values.valence
  return changes
}

function coordinatesChanged(before: NameFormValues, values: NameFormValues): boolean {
  return (
    parseCoordinate(values.lat) !== parseCoordinate(before.lat) ||
    parseCoordinate(values.lng) !== parseCoordinate(before.lng)
  )
}

export function hasChanges(changes: NameChanges): boolean {
  return Object.keys(changes).length > 0
}

/** The question before a merge. It says plainly that there is no undo. */
export function mergeQuestion(options: {
  info: NameKindInfo
  from: { name: string; momentCount: number }
  into: string
}): string {
  const { info, from, into } = options
  const moments = from.momentCount === 1 ? 'the 1 moment' : `all ${from.momentCount} moments`
  return (
    `Move ${moments} ${info.linkedBy} ${from.name} to ${into}, and remove ${from.name}? ` +
    'This cannot be undone.'
  )
}
