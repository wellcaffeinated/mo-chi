import type { RuntimeDeps } from '../deps.ts'
import { InputError, NotFoundError } from '../errors.ts'
import { TAG_KINDS, type Tag, type TagKind, type TagWithCount } from '../model.ts'
import { definedOnly } from '../objects.ts'
import type { Store } from '../store/index.ts'
import type { TagChanges } from '../store/tags.ts'
import { slugify } from './slug.ts'

const MAX_TAG_NAME_LENGTH = 80
const MAX_TAG_DESCRIPTION_LENGTH = 500

/** A tag named by a caller: just a name, or a place with coordinates. */
export type TagInput = string | { name: string; lat?: number; lng?: number }

export interface TagRef {
  kind: TagKind
  name: string
}

export interface TagUpdateInput extends TagRef {
  newName?: string
  description?: string
  emoji?: string | null
  lat?: number | null
  lng?: number | null
  /** Name of a tag of the same kind to move every moment to; this tag is then deleted. */
  mergeInto?: string
}

export interface TagUpdateResult {
  tag: Tag
  mergedFrom?: string
}

export interface EnsuredTags {
  /** Insert-if-missing statements, to batch with the statements that link them. */
  statements: D1PreparedStatement[]
  /** Tags that did not exist before, so a misspelling is visible to the caller. */
  created: TagRef[]
  slugs: string[]
}

interface NormalizedTagInput {
  name: string
  slug: string
  lat: number | null
  lng: number | null
}

export function createTagService(deps: { store: Store; runtime: RuntimeDeps }) {
  const { store, runtime } = deps

  async function ensure(kind: TagKind, inputs: TagInput[]): Promise<EnsuredTags> {
    const normalized = uniqueBySlug(inputs.map((input) => normalizeTagInput(kind, input)))
    const slugs = normalized.map((input) => input.slug)
    const existing = new Set((await store.tags.findBySlugs(kind, slugs)).map((tag) => tag.slug))
    const missing = normalized.filter((input) => !existing.has(input.slug))
    const createdAt = runtime.clock.now()
    return {
      statements: missing.map((input) =>
        store.tags.insertStatement({ id: runtime.ids('t'), kind, ...input, createdAt }),
      ),
      created: missing.map((input) => ({ kind, name: input.name })),
      slugs,
    }
  }

  async function findByName(name: string, kind?: TagKind): Promise<Tag> {
    const kinds = kind ? [kind] : TAG_KINDS
    const slug = slugify(name)
    const matches = (
      await Promise.all(kinds.map((candidate) => store.tags.findBySlugs(candidate, [slug])))
    ).flat()
    const [only, ...others] = matches
    if (!only) {
      throw new NotFoundError(
        `No ${kind ?? 'tag'} named "${name}". Call list_tags to see the names in use.`,
      )
    }
    if (others.length > 0) {
      const found = matches.map((tag) => tag.kind).join(', ')
      throw new InputError(`"${name}" is a tag of several kinds (${found}). Pass kind.`)
    }
    return only
  }

  async function update(input: TagUpdateInput): Promise<TagUpdateResult> {
    const tag = await findByName(input.name, input.kind)
    if (input.mergeInto !== undefined) return merge(tag, input.mergeInto)
    const changes = tagChanges(input)
    if (Object.keys(changes).length === 0) return { tag }
    await assertRenameIsFree(tag, changes.slug)
    await store.batch([store.tags.updateStatement(tag.id, changes)])
    return { tag: await getOrThrow(tag.id) }
  }

  async function merge(from: Tag, intoName: string): Promise<TagUpdateResult> {
    const into = await findByName(intoName, from.kind)
    if (into.id === from.id) throw new InputError('A tag cannot be merged into itself.')
    await store.batch(store.tags.mergeStatements(from.id, into.id))
    return { tag: into, mergedFrom: from.name }
  }

  async function assertRenameIsFree(tag: Tag, slug: string | undefined) {
    if (!slug || slug === tag.slug) return
    const [taken] = await store.tags.findBySlugs(tag.kind, [slug])
    if (taken) {
      throw new InputError(
        `A ${tag.kind} named "${taken.name}" already exists. Use merge_into to combine them.`,
      )
    }
  }

  async function getOrThrow(id: string): Promise<Tag> {
    const tag = await store.tags.get(id)
    if (!tag) throw new NotFoundError(`Tag ${id} no longer exists.`)
    return tag
  }

  return {
    ensure,
    findByName,
    update,
    list: (kind?: TagKind): Promise<TagWithCount[]> => store.tags.listWithCounts(kind),
  }
}

export type TagService = ReturnType<typeof createTagService>

function normalizeTagInput(kind: TagKind, input: TagInput): NormalizedTagInput {
  const raw = typeof input === 'string' ? { name: input } : input
  const name = assertTagName(raw.name)
  const hasCoordinates = raw.lat !== undefined || raw.lng !== undefined
  if (hasCoordinates && kind !== 'place') {
    throw new InputError(`Only places have coordinates; "${name}" is a ${kind}.`)
  }
  return { name, slug: slugify(name), lat: raw.lat ?? null, lng: raw.lng ?? null }
}

function uniqueBySlug(inputs: NormalizedTagInput[]): NormalizedTagInput[] {
  const bySlug = new Map(inputs.map((input) => [input.slug, input] as const))
  return [...bySlug.values()]
}

function assertTagName(name: string): string {
  const trimmed = name.trim()
  if (!trimmed || !slugify(trimmed))
    throw new InputError('A tag name needs at least one letter or digit.')
  if (trimmed.length > MAX_TAG_NAME_LENGTH) {
    throw new InputError(
      `Tag name "${trimmed.slice(0, 20)}..." is over ${MAX_TAG_NAME_LENGTH} characters.`,
    )
  }
  return trimmed
}

function tagChanges(input: TagUpdateInput) {
  const name = input.newName === undefined ? undefined : assertTagName(input.newName)
  if (input.description !== undefined && input.description.length > MAX_TAG_DESCRIPTION_LENGTH) {
    throw new InputError(`Description is over ${MAX_TAG_DESCRIPTION_LENGTH} characters.`)
  }
  const hasCoordinates = input.lat !== undefined || input.lng !== undefined
  if (hasCoordinates && input.kind !== 'place')
    throw new InputError('Only places have coordinates.')
  return definedOnly<TagChanges>({
    name,
    slug: name === undefined ? undefined : slugify(name),
    description: input.description,
    emoji: input.emoji,
    lat: input.lat,
    lng: input.lng,
  })
}
