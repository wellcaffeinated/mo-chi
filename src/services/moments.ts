import type { RuntimeDeps } from '../deps.ts'
import { InputError, NotFoundError } from '../errors.ts'
import type {
  Moment,
  MomentSource,
  MomentView,
  Mood,
  Page,
  PartialDate,
  TagKind,
} from '../model.ts'
import { definedOnly } from '../objects.ts'
import type { Store } from '../store/index.ts'
import type { MomentChanges, MomentFilter, SortOrder } from '../store/moments.ts'
import { assertPartialDate, isOrderedSpan } from './dates.ts'
import { slugify } from './slug.ts'
import type { TagInput, TagRef, TagService } from './tags.ts'

const MAX_TITLE_LENGTH = 200
const MAX_NOTE_LENGTH = 20_000
export const DEFAULT_PAGE_SIZE = 20
export const MAX_PAGE_SIZE = 100

const TAG_FIELDS = { people: 'person', places: 'place', themes: 'theme' } as const satisfies Record<
  string,
  TagKind
>
type TagField = keyof typeof TAG_FIELDS

export type MomentTagInputs = Partial<Record<TagField, TagInput[]>>

export interface NewMomentInput extends MomentTagInputs {
  title: string
  date: PartialDate
  endsOn?: PartialDate | null
  note?: string
  mood?: number | null
  highlight?: boolean
}

export interface MomentUpdateInput extends MomentTagInputs {
  title?: string
  date?: PartialDate
  /** null clears it. */
  endsOn?: PartialDate | null
  note?: string
  /** null clears it. */
  mood?: number | null
  highlight?: boolean
  addTags?: TagRef[]
  removeTags?: TagRef[]
}

export interface Author {
  email: string
  source: MomentSource
}

export interface MomentWriteResult {
  moment: MomentView
  /** Tags this write created, so a misspelled name is visible. */
  createdTags: TagRef[]
}

export interface FindMomentsInput {
  text?: string
  people?: string[]
  places?: string[]
  themes?: string[]
  from?: PartialDate
  to?: PartialDate
  mood?: number
  highlight?: boolean
  order?: SortOrder
  limit?: number
  offset?: number
}

export function createMomentService(deps: {
  store: Store
  tags: TagService
  runtime: RuntimeDeps
}) {
  const { store, tags, runtime } = deps

  async function add(input: NewMomentInput, author: Author): Promise<MomentWriteResult> {
    const id = runtime.ids('m')
    const fields = validateNewMoment(input)
    const tagged = await tagStatements({ momentId: id, replace: input })
    const insert = store.moments.insertStatement({
      id,
      ...fields,
      author: author.email,
      source: author.source,
      createdAt: runtime.clock.now(),
    })
    await store.batch([...tagged.ensure, insert, ...tagged.link])
    return { moment: await get(id), createdTags: tagged.created }
  }

  async function update(id: string, input: MomentUpdateInput): Promise<MomentWriteResult> {
    const current = await store.moments.get(id)
    if (!current) throw notFound(id)
    const changes = validateChanges(current, input)
    const tagged = await tagStatements({
      momentId: id,
      replace: input,
      add: input.addTags,
      remove: input.removeTags,
    })
    const updateMoment = store.moments.updateStatement(id, changes, runtime.clock.now())
    await store.batch([...tagged.ensure, ...tagged.unlink, ...tagged.link, updateMoment])
    return { moment: await get(id), createdTags: tagged.created }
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

  async function remove(id: string): Promise<void> {
    if (!(await store.moments.remove(id))) throw notFound(id)
  }

  async function hydrate(moments: Moment[]): Promise<MomentView[]> {
    const ids = moments.map((moment) => moment.id)
    const [tagsByMoment, photoCounts] = await Promise.all([
      store.tags.tagsForMoments(ids),
      store.attachments.readyCounts(ids),
    ])
    return moments.map((moment) => {
      const momentTags = tagsByMoment.get(moment.id) ?? []
      const ofKind = (kind: TagKind) => momentTags.filter((tag) => tag.kind === kind)
      return {
        ...moment,
        people: ofKind('person'),
        places: ofKind('place'),
        themes: ofKind('theme'),
        photoCount: photoCounts.get(moment.id) ?? 0,
      }
    })
  }

  async function tagStatements(options: {
    momentId: string
    replace: MomentTagInputs
    add?: TagRef[]
    remove?: TagRef[]
  }) {
    const { momentId } = options
    const additions = groupByKind(options.replace, options.add ?? [])
    const ensured = await Promise.all(
      additions.map(({ kind, inputs }) =>
        tags.ensure(kind, inputs).then((result) => ({ kind, ...result })),
      ),
    )
    const replacedKinds = tagFields(options.replace).map((field) => TAG_FIELDS[field])
    return {
      ensure: ensured.flatMap((result) => result.statements),
      created: ensured.flatMap((result) => result.created),
      unlink: [
        ...replacedKinds.map((kind) => store.tags.unlinkKindStatement(momentId, kind)),
        ...(options.remove ?? []).map((ref) =>
          store.tags.unlinkBySlugStatement({ momentId, kind: ref.kind, slug: slugify(ref.name) }),
        ),
      ],
      link: ensured.flatMap(({ kind, slugs }) =>
        slugs.map((slug) => store.tags.linkBySlugStatement({ momentId, kind, slug })),
      ),
    }
  }

  async function momentFilter(input: FindMomentsInput): Promise<MomentFilter> {
    const named = [
      ...(input.people ?? []).map((name) => tags.findByName(name, 'person')),
      ...(input.places ?? []).map((name) => tags.findByName(name, 'place')),
      ...(input.themes ?? []).map((name) => tags.findByName(name, 'theme')),
    ]
    const tagIds = (await Promise.all(named)).map((tag) => tag.id)
    return definedOnly<MomentFilter>({
      text: input.text?.trim() || undefined,
      tagIds: tagIds.length ? tagIds : undefined,
      from: input.from === undefined ? undefined : assertPartialDate(input.from, 'from'),
      to: input.to === undefined ? undefined : assertPartialDate(input.to, 'to'),
      mood: input.mood === undefined ? undefined : assertMood(input.mood),
      highlight: input.highlight,
    })
  }

  return { add, update, get, find, remove }
}

export type MomentService = ReturnType<typeof createMomentService>

function notFound(id: string) {
  return new NotFoundError(`No moment with id ${id}. Use find_moments to look it up.`)
}

function tagFields(inputs: MomentTagInputs): TagField[] {
  return (Object.keys(TAG_FIELDS) as TagField[]).filter((field) => inputs[field] !== undefined)
}

function groupByKind(replace: MomentTagInputs, add: TagRef[]) {
  return (Object.keys(TAG_FIELDS) as TagField[])
    .map((field) => {
      const kind = TAG_FIELDS[field]
      const added = add.filter((ref) => ref.kind === kind).map((ref) => ref.name)
      return { kind, inputs: [...(replace[field] ?? []), ...added] }
    })
    .filter(({ inputs }) => inputs.length > 0)
}

function validateNewMoment(input: NewMomentInput) {
  const occurredOn = assertPartialDate(input.date, 'date')
  const endsOn = input.endsOn ? assertPartialDate(input.endsOn, 'ends_on') : null
  assertSpan(occurredOn, endsOn)
  return {
    title: assertTitle(input.title),
    occurredOn,
    endsOn,
    note: assertNote(input.note ?? ''),
    mood: input.mood == null ? null : assertMood(input.mood),
    highlight: input.highlight ?? false,
  }
}

function validateChanges(current: Moment, input: MomentUpdateInput): MomentChanges {
  const occurredOn = input.date === undefined ? undefined : assertPartialDate(input.date, 'date')
  const endsOn =
    input.endsOn === undefined || input.endsOn === null
      ? input.endsOn
      : assertPartialDate(input.endsOn, 'ends_on')
  assertSpan(occurredOn ?? current.occurredOn, endsOn === undefined ? current.endsOn : endsOn)
  return definedOnly<MomentChanges>({
    title: input.title === undefined ? undefined : assertTitle(input.title),
    occurredOn,
    endsOn,
    note: input.note === undefined ? undefined : assertNote(input.note),
    mood: input.mood === undefined || input.mood === null ? input.mood : assertMood(input.mood),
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

const MOODS = [1, 2, 3, 4, 5] as const satisfies Mood[]

function assertMood(mood: number): Mood {
  const match = MOODS.find((candidate) => candidate === mood)
  if (match === undefined)
    throw new InputError('Mood is a whole number from 1 (rough) to 5 (wonderful).')
  return match
}

function assertSpan(occurredOn: PartialDate, endsOn: PartialDate | null) {
  if (endsOn === null || isOrderedSpan(occurredOn, endsOn)) return
  throw new InputError(`ends_on ${endsOn} is before the date ${occurredOn}.`)
}

function clampPageSize(limit: number | undefined): number {
  if (limit === undefined) return DEFAULT_PAGE_SIZE
  return Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(limit)))
}
