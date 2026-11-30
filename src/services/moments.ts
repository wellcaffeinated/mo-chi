import type {
  Author,
  CreatedNames,
  FindMomentsInput,
  MomentLinks,
  MomentUpdateInput,
  MomentWriteResult,
  NewMomentInput,
  YearCount,
} from '../contracts.ts'
import type { RuntimeDeps } from '../deps.ts'
import { InputError, NotFoundError } from '../errors.ts'
import type { Moment, MomentView, Page } from '../model.ts'
import { definedOnly } from '../objects.ts'
import type { Store } from '../store/index.ts'
import type { MomentChanges, MomentFilter } from '../store/moments.ts'
import { assertPartialDate } from './dates.ts'
import type { MoodService } from './moods.ts'
import { type EnsuredNames, normalizeName } from './names.ts'
import type { PeopleService } from './people.ts'
import type { PlaceService } from './places.ts'
import { normalizeTag, type TagService } from './tags.ts'

const MAX_TITLE_LENGTH = 200
const MAX_NOTE_LENGTH = 20_000
export const DEFAULT_PAGE_SIZE = 20
export const MAX_PAGE_SIZE = 100

const LINK_FIELDS = ['people', 'moods', 'tags'] as const satisfies (keyof MomentLinks)[]
type LinkField = (typeof LINK_FIELDS)[number]

/** How one list field of a moment is created, keyed and linked. */
interface LinkKind {
  ensure: (names: string[]) => Promise<EnsuredNames>
  /** The key a name links by, without creating it. */
  key: (name: string) => string
  link: (momentId: string, key: string) => D1PreparedStatement
  unlink: (momentId: string, key: string) => D1PreparedStatement
  unlinkAll: (momentId: string) => D1PreparedStatement
}

interface LinkChanges {
  ensure: D1PreparedStatement[]
  unlink: D1PreparedStatement[]
  link: D1PreparedStatement[]
  created: CreatedNames
}

export function createMomentService(deps: {
  store: Store
  runtime: RuntimeDeps
  people: PeopleService
  places: PlaceService
  moods: MoodService
  tags: TagService
  photos: R2Bucket
}) {
  const { store, runtime, photos } = deps

  const slugOf = (name: string) => normalizeName(name).slug
  const LinkKinds: Record<LinkField, LinkKind> = {
    people: {
      ensure: deps.people.ensure,
      key: slugOf,
      link: (momentId, slug) => store.people.linkBySlugStatement({ momentId, slug }),
      unlink: (momentId, slug) => store.people.unlinkBySlugStatement({ momentId, slug }),
      unlinkAll: store.people.unlinkAllStatement,
    },
    moods: {
      ensure: deps.moods.ensure,
      key: slugOf,
      link: (momentId, slug) => store.moods.linkBySlugStatement({ momentId, slug }),
      unlink: (momentId, slug) => store.moods.unlinkBySlugStatement({ momentId, slug }),
      unlinkAll: store.moods.unlinkAllStatement,
    },
    tags: {
      ensure: deps.tags.ensure,
      key: normalizeTag,
      link: (momentId, tag) => store.tags.linkStatement({ momentId, tag }),
      unlink: (momentId, tag) => store.tags.unlinkStatement({ momentId, tag }),
      unlinkAll: store.tags.unlinkAllStatement,
    },
  }

  async function add(input: NewMomentInput, author: Author): Promise<MomentWriteResult> {
    const id = runtime.ids('m')
    const fields = validateNewMoment(input)
    const [links, place] = await Promise.all([linkChanges(id, input), placeChange(id, input.place)])
    const insert = store.moments.insertStatement({
      id,
      ...fields,
      placeId: null,
      author: author.email,
      source: author.source,
      createdAt: runtime.clock.now(),
    })
    await store.batch([...links.ensure, ...place.ensure, insert, ...links.link, ...place.set])
    return { moment: await get(id), created: { ...links.created, places: place.created } }
  }

  async function update(id: string, input: MomentUpdateInput): Promise<MomentWriteResult> {
    if (!(await store.moments.get(id))) throw notFound(id)
    const changes = validateChanges(input)
    const [links, place] = await Promise.all([linkChanges(id, input), placeChange(id, input.place)])
    await store.batch([
      ...links.ensure,
      ...place.ensure,
      ...links.unlink,
      ...links.link,
      ...place.set,
      store.moments.updateStatement(id, changes, runtime.clock.now()),
    ])
    return { moment: await get(id), created: { ...links.created, places: place.created } }
  }

  async function get(id: string): Promise<MomentView> {
    const moment = await store.moments.get(id)
    if (!moment) throw notFound(id)
    const [view] = await hydrate([moment])
    if (!view) throw notFound(id)
    return view
  }

  async function find(input: FindMomentsInput): Promise<Page<MomentView>> {
    const filter = await momentFilter(input)
    const limit = clampPageSize(input.limit)
    const offset = Math.max(0, Math.floor(input.offset ?? 0))
    const { moments, total } = await store.moments.list({
      filter,
      page: { limit, offset },
      order: input.order,
    })
    return { items: await hydrate(moments), total, offset }
  }

  async function yearCounts(input: FindMomentsInput): Promise<YearCount[]> {
    return store.moments.countsByYear(await momentFilter(input))
  }

  // The rows go with the moment (ON DELETE CASCADE) but the files are R2's, so they are
  // deleted here. The moment goes first: a failure then leaves unused files, never a mochi
  // whose photos are missing.
  async function remove(id: string): Promise<void> {
    const photoKeys = await store.attachments.r2KeysForMoment(id)
    if (!(await store.moments.remove(id))) throw notFound(id)
    if (photoKeys.length > 0) await photos.delete(photoKeys)
  }

  async function hydrate(moments: Moment[]): Promise<MomentView[]> {
    const ids = moments.map((moment) => moment.id)
    const placeIds = [...new Set(moments.flatMap((moment) => moment.placeId ?? []))]
    const [people, moods, tags, places, photos] = await Promise.all([
      store.people.forMoments(ids),
      store.moods.forMoments(ids),
      store.tags.forMoments(ids),
      store.places.getMany(placeIds),
      store.attachments.readyForMoments(ids),
    ])
    return moments.map((moment) => ({
      ...moment,
      place: moment.placeId ? (places.get(moment.placeId) ?? null) : null,
      people: people.get(moment.id) ?? [],
      moods: moods.get(moment.id) ?? [],
      tags: tags.get(moment.id) ?? [],
      photos: photos.get(moment.id) ?? [],
    }))
  }

  /** Statements that create new names and replace, add or remove a moment's links. */
  async function linkChanges(
    momentId: string,
    input: MomentLinks & Pick<MomentUpdateInput, 'add' | 'remove'>,
  ): Promise<LinkChanges> {
    const perField = await Promise.all(
      LINK_FIELDS.map(async (field) => {
        const kind = LinkKinds[field]
        const replaced = input[field]
        const named = [...(replaced ?? []), ...(input.add?.[field] ?? [])]
        const ensured = named.length > 0 ? await kind.ensure(named) : null
        const removed = (input.remove?.[field] ?? []).map(kind.key)
        return {
          field,
          ensure: ensured?.statements ?? [],
          created: ensured?.created ?? [],
          unlink: [
            ...(replaced === undefined ? [] : [kind.unlinkAll(momentId)]),
            ...removed.map((key) => kind.unlink(momentId, key)),
          ],
          link: (ensured?.keys ?? []).map((key) => kind.link(momentId, key)),
        }
      }),
    )
    const createdOf = (field: LinkField) =>
      perField.find((entry) => entry.field === field)?.created ?? []
    return {
      ensure: perField.flatMap((entry) => entry.ensure),
      unlink: perField.flatMap((entry) => entry.unlink),
      link: perField.flatMap((entry) => entry.link),
      created: {
        people: createdOf('people'),
        places: [],
        moods: createdOf('moods'),
        tags: createdOf('tags'),
      },
    }
  }

  /** Statements that create a new place and point the moment at it; null clears it. */
  async function placeChange(momentId: string, place: string | null | undefined) {
    if (place === undefined) return { ensure: [], set: [], created: [] }
    if (place === null) {
      return {
        ensure: [],
        set: [store.moments.setPlaceBySlugStatement({ momentId, slug: null })],
        created: [],
      }
    }
    const ensured = await deps.places.ensure([place])
    return {
      ensure: ensured.statements,
      set: ensured.keys.map((slug) => store.moments.setPlaceBySlugStatement({ momentId, slug })),
      created: ensured.created,
    }
  }

  async function momentFilter(input: FindMomentsInput): Promise<MomentFilter> {
    const [people, place, moods, tags] = await Promise.all([
      Promise.all((input.people ?? []).map(deps.people.findByName)),
      input.place === undefined ? undefined : deps.places.findByName(input.place),
      Promise.all((input.moods ?? []).map(deps.moods.findByName)),
      Promise.all((input.tags ?? []).map(deps.tags.findByName)),
    ])
    return definedOnly<MomentFilter>({
      text: input.text?.trim() || undefined,
      personIds: people.length ? people.map((person) => person.id) : undefined,
      placeId: place?.id,
      moodIds: moods.length ? moods.map((mood) => mood.id) : undefined,
      tags: tags.length ? tags.map((tag) => tag.name) : undefined,
      from: input.from === undefined ? undefined : assertPartialDate(input.from, 'from'),
      to: input.to === undefined ? undefined : assertPartialDate(input.to, 'to'),
      highlight: input.highlight,
    })
  }

  return { add, update, get, find, yearCounts, remove }
}

export type MomentService = ReturnType<typeof createMomentService>

function notFound(id: string) {
  return new NotFoundError(`No moment with id ${id}. Use find_moments to look it up.`)
}

function validateNewMoment(input: NewMomentInput) {
  return {
    title: assertTitle(input.title),
    occurredOn: assertPartialDate(input.date, 'date'),
    note: assertNote(input.note ?? ''),
    highlight: input.highlight ?? false,
  }
}

function validateChanges(input: MomentUpdateInput): MomentChanges {
  return definedOnly<MomentChanges>({
    title: input.title === undefined ? undefined : assertTitle(input.title),
    occurredOn: input.date === undefined ? undefined : assertPartialDate(input.date, 'date'),
    note: input.note === undefined ? undefined : assertNote(input.note),
    highlight: input.highlight,
  })
}

function assertTitle(title: string): string {
  const trimmed = title.trim()
  if (!trimmed) throw new InputError('A moment needs a title.')
  if (trimmed.length > MAX_TITLE_LENGTH) {
    throw new InputError(
      `Title is ${trimmed.length} characters; keep it under ${MAX_TITLE_LENGTH}.`,
    )
  }
  return trimmed
}

function assertNote(note: string): string {
  if (note.length > MAX_NOTE_LENGTH) {
    throw new InputError(`Note is ${note.length} characters; the limit is ${MAX_NOTE_LENGTH}.`)
  }
  return note
}

function clampPageSize(limit: number | undefined): number {
  if (limit === undefined) return DEFAULT_PAGE_SIZE
  return Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(limit)))
}
