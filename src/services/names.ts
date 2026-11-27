// People, places and moods are created the first time a moment names them. Names match by
// slug, so "Maya" and "maya" are one person and the first spelling stays the display name.
import type { RenameOrMerge, UpdateResult } from '../contracts.ts'
import { InputError, NotFoundError } from '../errors.ts'
import type { NamedKind, WithCount } from '../model.ts'
import { slugify } from './slug.ts'

const MAX_NAME_LENGTH = 80
export const MAX_DESCRIPTION_LENGTH = 500

export interface NamedLookup {
  findBySlugs: (slugs: string[]) => Promise<{ slug: string }[]>
}

export interface EnsuredNames {
  /** Insert-if-missing statements, to batch with the statements that link them. */
  statements: D1PreparedStatement[]
  /** Names that did not exist before, so a misspelling is visible to the caller. */
  created: string[]
  /** One key (slug, or tag text) per distinct input name, in input order. */
  keys: string[]
}

export async function ensureNames(options: {
  names: string[]
  lookup: NamedLookup
  /** Builds the insert for a missing name. */
  insert: (name: { name: string; slug: string }) => D1PreparedStatement
}): Promise<EnsuredNames> {
  const named = uniqueBySlug(options.names.map(normalizeName))
  const keys = named.map((entry) => entry.slug)
  const existing = new Set((await options.lookup.findBySlugs(keys)).map((row) => row.slug))
  const missing = named.filter((entry) => !existing.has(entry.slug))
  return {
    statements: missing.map(options.insert),
    created: missing.map((entry) => entry.name),
    keys,
  }
}

export function normalizeName(raw: string): { name: string; slug: string } {
  const name = raw.trim()
  const slug = slugify(name)
  if (!slug) throw new InputError('A name needs at least one letter or digit.')
  if (name.length > MAX_NAME_LENGTH) {
    throw new InputError(`Name "${name.slice(0, 20)}..." is over ${MAX_NAME_LENGTH} characters.`)
  }
  return { name, slug }
}

export function assertDescription(description: string): string {
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    throw new InputError(`Description is over ${MAX_DESCRIPTION_LENGTH} characters.`)
  }
  return description
}

function uniqueBySlug<T extends { slug: string }>(entries: T[]): T[] {
  return [...new Map(entries.map((entry) => [entry.slug, entry] as const)).values()]
}

interface Named {
  id: string
  name: string
  slug: string
}

/** What the people, places and moods stores have in common. */
export interface NamedStore<Item extends Named> {
  findBySlugs: (slugs: string[]) => Promise<Item[]>
  get: (id: string) => Promise<Item | null>
  insertStatement: (item: Item) => D1PreparedStatement
  updateStatement: (item: Item) => D1PreparedStatement
  mergeStatements: (fromId: string, intoId: string) => D1PreparedStatement[]
  listWithCounts: () => Promise<WithCount<Item>[]>
}

/** Find, create, list, rename, edit and merge for one slug-named kind. */
export function createNamedService<Item extends Named, Input extends RenameOrMerge>(deps: {
  kind: NamedKind
  store: NamedStore<Item>
  batch: (statements: D1PreparedStatement[]) => Promise<unknown>
  /** A new row for a name seen for the first time. */
  newItem: (name: { name: string; slug: string }) => Item
  /** Validates the kind's own fields in `input` and applies them. */
  applyDetails: (item: Item, input: Input) => Item
}) {
  const { kind, store, batch } = deps

  async function ensure(names: string[]): Promise<EnsuredNames> {
    return ensureNames({
      names,
      lookup: store,
      insert: (name) => store.insertStatement(deps.newItem(name)),
    })
  }

  async function findByName(name: string): Promise<Item> {
    const [found] = await store.findBySlugs([slugify(name)])
    if (!found) {
      throw new NotFoundError(
        `No ${kind} named "${name}". Call list_names to see the names in use.`,
      )
    }
    return found
  }

  async function update(input: Input): Promise<UpdateResult<Item>> {
    const item = await findByName(input.name)
    if (input.mergeInto !== undefined) return merge(item, input.mergeInto)
    const renamed = input.newName === undefined ? item : await rename(item, input.newName)
    const updated = deps.applyDetails(renamed, input)
    await batch([store.updateStatement(updated)])
    return { item: await getOrThrow(item.id) }
  }

  async function rename(item: Item, newName: string): Promise<Item> {
    const { name, slug } = normalizeName(newName)
    if (slug === item.slug) return { ...item, name }
    const [taken] = await store.findBySlugs([slug])
    if (taken) {
      throw new InputError(
        `A ${kind} named "${taken.name}" already exists. Use merge_into to combine them.`,
      )
    }
    return { ...item, name, slug }
  }

  async function merge(from: Item, intoName: string): Promise<UpdateResult<Item>> {
    const into = await findByName(intoName)
    if (into.id === from.id) throw new InputError(`A ${kind} cannot be merged into itself.`)
    await batch(store.mergeStatements(from.id, into.id))
    return { item: into, mergedFrom: from.name }
  }

  async function getOrThrow(id: string): Promise<Item> {
    const item = await store.get(id)
    if (!item) throw new NotFoundError(`That ${kind} no longer exists.`)
    return item
  }

  return { ensure, findByName, update, list: () => store.listWithCounts() }
}
