// Where the shop gets its moments. The shop only knows this interface: the demo life in
// memory fills it in the workbench and the tests, and the Worker's JSON API fills it in the
// app, so nothing else in the shop changes (plan section 8).

import type { MomentUpdateInput, NewMomentInput } from '../../../../src/contracts.ts'
import {
  draftToDemoMoment,
  type MochiDraft,
  savedPhotos,
} from '../../components/add-mochi/mochi-draft.ts'
import { createEditSaver, type FailedRemoval } from '../../components/add-mochi/save-edit.ts'
import {
  createMochiSaver,
  type FailedPhoto,
  messageOf,
} from '../../components/add-mochi/save-mochi.ts'
import {
  type Suggestions,
  suggestionsFromMoments,
  valenceLookup,
} from '../../components/add-mochi/suggestions.ts'
import {
  type FindMomentsInput,
  type MomentView,
  type Mood,
  type Page,
  type Person,
  type Place,
  photoUrl,
  type Tag,
  type WithCount,
} from '../../lib/api.ts'
import { DEMO_MOMENTS } from '../../lib/demo-life.ts'
import type { ShopMoment } from './shop-moment.ts'

export type ShopAddResult =
  | { status: 'added'; moment: ShopMoment; failedPhotos: FailedPhoto[] }
  | { status: 'failed'; message: string }

export type ShopUpdateResult =
  | {
      status: 'updated'
      moment: ShopMoment
      failedPhotos: FailedPhoto[]
      failedRemovals: FailedRemoval[]
    }
  | { status: 'failed'; message: string }

export type ShopRemoveResult = { status: 'removed' } | { status: 'failed'; message: string }

export interface ShopSource {
  /** Every moment of the life, all pages. */
  load: () => Promise<readonly ShopMoment[]>
  /** Turns a handed-in slip into a moment of the shop. */
  add: (draft: MochiDraft) => Promise<ShopAddResult>
  /** Saves an edited slip over the moment with this id. */
  update: (id: string, draft: MochiDraft) => Promise<ShopUpdateResult>
  /** Deletes the moment with this id, photos and all. */
  remove: (id: string) => Promise<ShopRemoveResult>
  /** What the slip offers: every mood, person, place and tag there is, most used first. */
  suggestions: () => Promise<Suggestions>
}

/** The parts of the api client the shop needs (`ApiClient` fits). */
export interface ShopApi {
  findMoments: (input: FindMomentsInput) => Promise<Page<MomentView>>
  getMoment: (id: string) => Promise<MomentView>
  updateMoment: (id: string, input: MomentUpdateInput) => Promise<unknown>
  deleteMoment: (id: string) => Promise<void>
  deletePhoto: (id: string) => Promise<void>
  addMoment: (input: NewMomentInput) => Promise<{ moment: { id: string } }>
  uploadPhoto: (momentId: string, photo: { blob: Blob; filename: string }) => Promise<void>
  listMoods: () => Promise<WithCount<Mood>[]>
  listPeople: () => Promise<WithCount<Person>[]>
  listPlaces: () => Promise<WithCount<Place>[]>
  listTags: () => Promise<WithCount<Tag>[]>
}

const ADDED_ID_PREFIX = 'added-'

/** A source on the demo life: nothing is saved anywhere, a slip just becomes a moment. */
export function createDemoSource(options: { moments?: readonly ShopMoment[] } = {}): ShopSource {
  const moments = options.moments ?? DEMO_MOMENTS
  const valenceOf = valenceLookup(suggestionsFromMoments(moments).moods)
  let current = moments
  let addedCount = 0

  async function load() {
    return current
  }

  async function add(draft: MochiDraft): Promise<ShopAddResult> {
    addedCount += 1
    // The slip's photo preview URLs are kept, so the details sheet shows the pictures.
    return {
      status: 'added',
      moment: draftToDemoMoment(draft, { id: `${ADDED_ID_PREFIX}${addedCount}`, valenceOf }),
      failedPhotos: [],
    }
  }

  async function update(id: string, draft: MochiDraft): Promise<ShopUpdateResult> {
    // The slip has no highlight, so an edit keeps the one the moment had.
    const highlight = current.find((moment) => moment.id === id)?.highlight ?? false
    const moment = { ...draftToDemoMoment(draft, { id, valenceOf }), highlight }
    current = current.map((existing) => (existing.id === id ? moment : existing))
    return { status: 'updated', moment, failedPhotos: [], failedRemovals: [] }
  }

  async function remove(id: string): Promise<ShopRemoveResult> {
    current = current.filter((moment) => moment.id !== id)
    return { status: 'removed' }
  }

  async function suggestions() {
    return suggestionsFromMoments(moments)
  }

  return { load, add, update, remove, suggestions }
}

/** A moment from the API as the shop shows it: names only, and photos by their URLs. */
export function momentToShopMoment(moment: MomentView): ShopMoment {
  return {
    id: moment.id,
    title: moment.title,
    date: moment.occurredOn,
    moods: moment.moods.map((mood) => ({ name: mood.name, valence: mood.valence })),
    note: moment.note,
    photos: moment.photos.map((photo) => ({
      id: photo.id,
      caption: photo.caption,
      url: photoUrl(photo.id),
    })),
    highlight: moment.highlight,
    people: moment.people.map((person) => person.name),
    place: moment.place?.name ?? null,
    tags: moment.tags.map((tag) => tag.name),
  }
}

/** The server's largest page (`MAX_PAGE_SIZE`, src/services/moments.ts). */
const PAGE_SIZE = 100

/** The demo life is oldest first, and the journey's counter pile follows the list's order;
 *  the shelves and the basket heaps place themselves. So the pages are asked for oldest
 *  first, to load in the order the shop was built around. */
const ORDER = 'oldest' satisfies FindMomentsInput['order']

export function createApiSource(options: { api: ShopApi }): ShopSource {
  const { api } = options

  async function load(): Promise<readonly ShopMoment[]> {
    const moments: ShopMoment[] = []
    let total: number | null = null
    let offset = 0
    // Walk the pages until together they hold every moment there is.
    while (total === null || moments.length < total) {
      const page = await api.findMoments({ limit: PAGE_SIZE, offset, order: ORDER })
      total = page.total
      // A page that comes back empty says the rest are not coming, whatever the count said.
      if (page.items.length === 0) break
      moments.push(...page.items.map(momentToShopMoment))
      offset += page.items.length
    }
    return moments
  }

  async function add(draft: MochiDraft): Promise<ShopAddResult> {
    // The moment first, then its photos; the saver says which photos did not upload.
    const result = await createMochiSaver({ api, draft }).run()
    if (result.status === 'not-created') return { status: 'failed', message: result.message }
    try {
      // Fetched back so the added moment carries its photos' real ids and URLs.
      const moment = momentToShopMoment(await api.getMoment(result.momentId))
      return { status: 'added', moment, failedPhotos: result.failedPhotos }
    } catch (caught) {
      // The mochi was saved; only showing it failed. The message says so, because handing
      // the slip in again would save the same mochi twice.
      return {
        status: 'failed',
        message: `It was saved, but the shop could not show it: ${messageOf(caught)}`,
      }
    }
  }

  async function update(id: string, draft: MochiDraft): Promise<ShopUpdateResult> {
    // Which saved photos were taken off is read from the server, not from the shop's copy,
    // so a photo added elsewhere meanwhile is not deleted by mistake.
    let removedPhotoIds: string[]
    try {
      const keep = new Set(savedPhotos(draft).map((photo) => photo.id))
      const before = await api.getMoment(id)
      removedPhotoIds = before.photos
        .map((photo) => photo.id)
        .filter((photoId) => !keep.has(photoId))
    } catch (caught) {
      return { status: 'failed', message: messageOf(caught) }
    }
    const result = await createEditSaver({ api, momentId: id, draft, removedPhotoIds }).run()
    if (result.status === 'not-saved') return { status: 'failed', message: result.message }
    try {
      const moment = momentToShopMoment(await api.getMoment(id))
      const { failedPhotos, failedRemovals } = result
      return { status: 'updated', moment, failedPhotos, failedRemovals }
    } catch (caught) {
      // The changes were saved; only showing them failed. Handing the slip in again would
      // upload its new photos a second time, so the message says so.
      return {
        status: 'failed',
        message: `It was saved, but the shop could not show it: ${messageOf(caught)}`,
      }
    }
  }

  async function remove(id: string): Promise<ShopRemoveResult> {
    try {
      await api.deleteMoment(id)
      return { status: 'removed' }
    } catch (caught) {
      return { status: 'failed', message: messageOf(caught) }
    }
  }

  // The lists come most used first (src/store), and hold the names no moment uses yet too:
  // a mood made on the moods page is offered before it is ever felt.
  async function suggestions(): Promise<Suggestions> {
    const [moods, people, places, tags] = await Promise.all([
      api.listMoods(),
      api.listPeople(),
      api.listPlaces(),
      api.listTags(),
    ])
    return {
      moods: moods.map(({ name, valence, emoji }) => ({ name, valence, emoji })),
      people: people.map(({ name }) => name),
      places: places.map(({ name }) => name),
      tags: tags.map(({ name }) => name),
    }
  }

  return { load, add, update, remove, suggestions }
}
