// The add slip's state (a draft), and how it maps to the API's `NewMomentInput`, to the
// bench's demo moment, and to the messages a bad draft gets.
import type { MomentUpdateInput, NewMomentInput } from '../../../../src/contracts.ts'
import type { DatePrecision } from '../../../../src/services/dates.ts'
import { parsePartialDate } from '../../../../src/services/dates.ts'
import type { DemoMoment } from '../../lib/demo-life.ts'
import type { FeltMood } from '../../lib/feeling.ts'
import { localToday, toFullDate, trimDate } from '../../lib/moment-form.ts'
import type { SheetMoment } from '../details-sheet/details-lines.ts'

/**
 * A photo on the slip. It is being prepared (shrunk in the browser) until it is ready to be
 * uploaded, or it failed and says why; a ready photo always has its blob and a failed one
 * always has its problem. A saved photo is already on the server (its id is the attachment's
 * id), so it has its picture's address and nothing to upload.
 */
export type DraftPhoto =
  | { status: 'saved'; id: string; caption: string; url: string }
  | { status: 'preparing'; id: string; filename: string }
  | { status: 'ready'; id: string; filename: string; blob: Blob; previewUrl: string }
  | { status: 'failed'; id: string; filename: string; problem: string }

export type ReadyPhoto = Extract<DraftPhoto, { status: 'ready' }>
export type SavedPhoto = Extract<DraftPhoto, { status: 'saved' }>

export interface MochiDraft {
  title: string
  /** YYYY, YYYY-MM or YYYY-MM-DD: its length is the precision. */
  date: string
  moods: string[]
  people: string[]
  /** One place name, or '' for none. */
  place: string
  tags: string[]
  note: string
  photos: DraftPhoto[]
}

export function blankDraft(today: Date): MochiDraft {
  return {
    title: '',
    date: localToday(today),
    moods: [],
    people: [],
    place: '',
    tags: [],
    note: '',
    photos: [],
  }
}

export function precisionOf(date: string): DatePrecision {
  return parsePartialDate(date)?.precision ?? 'day'
}

/**
 * The same date at another precision. Coarser keeps the start of the date ("2019-03-05"
 * to "2019-03"); finer is today when today is inside the date, else the first of it.
 */
export function withPrecision(date: string, precision: DatePrecision, today: Date): string {
  const now = localToday(today)
  const current = precisionOf(date)
  if (current === precision) return date
  const coarser = trimDate(toFullDate(date), precision)
  if (precision === 'year' || precision === 'month') return coarser
  return now.startsWith(date) ? now : toFullDate(date)
}

export type DraftField = 'title' | 'date' | 'photos'

export interface DraftProblem {
  field: DraftField
  message: string
}

const TITLE_PROBLEM = 'Give the mochi a few words, so you know which one it is.'
const DATE_PROBLEM = 'That is not a day yet. Pick a day, a month or a year.'
const PHOTOS_PREPARING_PROBLEM = 'A photo is still getting ready. Give it a moment.'
const PHOTOS_FAILED_PROBLEM = 'A photo did not work. Take it off to add the mochi, or add it again.'
const FUTURE_PROBLEM = 'That day has not come yet. A mochi is a moment that has happened.'

/** What stops the draft being added; empty when it is fine. */
export function problemsWith(draft: MochiDraft, today: Date): DraftProblem[] {
  const problems: DraftProblem[] = []
  if (draft.title.trim() === '') problems.push({ field: 'title', message: TITLE_PROBLEM })
  const parsed = parsePartialDate(draft.date)
  if (!parsed) {
    problems.push({ field: 'date', message: DATE_PROBLEM })
  } else if (isAfter(draft.date, localToday(today))) {
    problems.push({ field: 'date', message: FUTURE_PROBLEM })
  }
  if (draft.photos.some(isPreparing)) {
    problems.push({ field: 'photos', message: PHOTOS_PREPARING_PROBLEM })
  } else if (draft.photos.some(isFailed)) {
    problems.push({ field: 'photos', message: PHOTOS_FAILED_PROBLEM })
  }
  return problems
}

const isPreparing = (photo: DraftPhoto) => photo.status === 'preparing'
const isFailed = (photo: DraftPhoto) => photo.status === 'failed'

/** The photos that are ready to upload, in the order they were picked. */
export function readyPhotos(draft: Pick<MochiDraft, 'photos'>): ReadyPhoto[] {
  return draft.photos.filter((photo): photo is ReadyPhoto => photo.status === 'ready')
}

/** The photos that were already on the mochi and are still on the slip. */
export function savedPhotos(draft: Pick<MochiDraft, 'photos'>): SavedPhoto[] {
  return draft.photos.filter((photo): photo is SavedPhoto => photo.status === 'saved')
}

/** The photo with the same id swapped for `next`; unchanged when it is no longer on the slip. */
export function replacePhoto(photos: readonly DraftPhoto[], next: DraftPhoto): DraftPhoto[] {
  return photos.map((photo) => (photo.id === next.id ? next : photo))
}

export function withoutPhoto(photos: readonly DraftPhoto[], id: string): DraftPhoto[] {
  return photos.filter((photo) => photo.id !== id)
}

/** A date is in the future when its start (the first of its month or year) is after today. */
function isAfter(date: string, todayDate: string): boolean {
  return toFullDate(date) > todayDate
}

/** True when the slip holds anything the person typed or picked, so cancelling should ask. */
export function hasChanges(draft: MochiDraft, untouched: MochiDraft): boolean {
  return JSON.stringify(normalised(draft)) !== JSON.stringify(normalised(untouched))
}

function normalised(draft: MochiDraft) {
  return {
    title: draft.title.trim(),
    date: draft.date,
    moods: cleanNames(draft.moods),
    people: cleanNames(draft.people),
    place: draft.place.trim(),
    tags: cleanNames(draft.tags),
    note: draft.note.trim(),
    photos: draft.photos.map((photo) => photo.id),
  }
}

function cleanNames(names: readonly string[]): string[] {
  return [...new Set(names.map((name) => name.trim()).filter(Boolean))]
}

/** The API's input: trimmed, with empty fields left out. */
export function draftToNewMoment(draft: MochiDraft): NewMomentInput {
  const place = draft.place.trim()
  const note = draft.note.trim()
  const people = cleanNames(draft.people)
  const moods = cleanNames(draft.moods)
  const tags = cleanNames(draft.tags)
  return {
    title: draft.title.trim(),
    date: draft.date,
    ...(note ? { note } : {}),
    ...(place ? { place } : {}),
    ...(people.length ? { people } : {}),
    ...(moods.length ? { moods } : {}),
    ...(tags.length ? { tags } : {}),
  }
}

/**
 * A saved mochi as an edit slip opens on it. Only photos with an id and a picture can be
 * shown as saved ones; the demo life's photos have neither, so they do not appear.
 */
export function momentToDraft(moment: SheetMoment): MochiDraft {
  return {
    title: moment.title,
    date: moment.date,
    moods: moment.moods.map((mood) => mood.name),
    people: [...moment.people],
    place: moment.place ?? '',
    tags: [...moment.tags],
    note: moment.note,
    photos: moment.photos.flatMap((photo): DraftPhoto[] =>
      photo.id && photo.url
        ? [{ status: 'saved', id: photo.id, caption: photo.caption, url: photo.url }]
        : [],
    ),
  }
}

/**
 * What saving an edited slip tells the API. Lists replace the whole list, so a name taken off
 * the slip is taken off the mochi; an empty place clears it. The highlight is left out: the
 * slip has no control for it, so it stays as it was.
 */
export function draftToMomentUpdate(draft: MochiDraft): MomentUpdateInput {
  return {
    title: draft.title.trim(),
    date: draft.date,
    note: draft.note.trim(),
    place: draft.place.trim() || null,
    people: cleanNames(draft.people),
    moods: cleanNames(draft.moods),
    tags: cleanNames(draft.tags),
  }
}

/** A demo moment whose photos can carry the picture itself, as the details sheet shows it. */
export type AddedMoment = Omit<DemoMoment, 'photos'> & {
  photos: { id?: string; caption: string; url?: string }[]
}

/** The bench's moment, given each known mood's valence (a new mood has none). */
export function draftToDemoMoment(
  draft: MochiDraft,
  options: { id: string; valenceOf: (moodName: string) => number | null },
): AddedMoment {
  const input = draftToNewMoment(draft)
  return {
    id: options.id,
    title: input.title,
    date: input.date,
    moods: (input.moods ?? []).map((name) => ({ name, valence: options.valenceOf(name) })),
    tags: input.tags ?? [],
    people: input.people ?? [],
    place: input.place ?? null,
    note: input.note ?? '',
    photos: draft.photos.flatMap((photo) => {
      if (photo.status === 'saved') {
        return [{ id: photo.id, caption: photo.caption, url: photo.url }]
      }
      if (photo.status === 'ready') return [{ caption: '', url: photo.previewUrl }]
      return []
    }),
    highlight: false,
  }
}

/** The moods as the mochi reads them, for the live preview. */
export function feltMoods(
  names: readonly string[],
  valenceOf: (moodName: string) => number | null,
): FeltMood[] {
  return cleanNames(names).map((name) => ({ valence: valenceOf(name) }))
}
