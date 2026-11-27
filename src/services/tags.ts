// Tags are short words keyed by their normalized text, so "Climbing" and "climbing" are one.
import type { TagUpdateInput, UpdateResult } from '../contracts.ts'
import { InputError, NotFoundError } from '../errors.ts'
import type { Tag, WithCount } from '../model.ts'
import type { Store } from '../store/index.ts'
import type { EnsuredNames } from './names.ts'
import { slugify } from './slug.ts'

const MAX_TAG_LENGTH = 80

export function createTagService(deps: { store: Store }) {
  const { store } = deps

  async function ensure(names: string[]): Promise<EnsuredNames> {
    const keys = [...new Set(names.map(normalizeTag))]
    const existing = new Set((await store.tags.findByNames(keys)).map((tag) => tag.name))
    const missing = keys.filter((key) => !existing.has(key))
    return {
      statements: missing.map(store.tags.insertStatement),
      created: missing,
      keys,
    }
  }

  async function findByName(name: string): Promise<Tag> {
    const tag = await store.tags.get(normalizeTag(name))
    if (!tag) {
      throw new NotFoundError(`No tag "${name}". Call list_names to see the names in use.`)
    }
    return tag
  }

  async function update(input: TagUpdateInput): Promise<UpdateResult<Tag>> {
    const tag = await findByName(input.name)
    if (input.mergeInto !== undefined) return merge(tag, input.mergeInto)
    const name = input.newName === undefined ? tag.name : await freeName(tag, input.newName)
    const statements = [
      ...(name === tag.name ? [] : [store.tags.renameStatement({ from: tag.name, to: name })]),
      ...(input.emoji === undefined
        ? []
        : [store.tags.setEmojiStatement({ name, emoji: input.emoji })]),
    ]
    if (statements.length > 0) await store.batch(statements)
    return { item: await findByName(name) }
  }

  async function freeName(tag: Tag, newName: string): Promise<string> {
    const name = normalizeTag(newName)
    if (name === tag.name) return name
    if (await store.tags.get(name)) {
      throw new InputError(`The tag "${name}" already exists. Use merge_into to combine them.`)
    }
    return name
  }

  async function merge(from: Tag, intoName: string): Promise<UpdateResult<Tag>> {
    const into = await findByName(intoName)
    if (into.name === from.name) throw new InputError('A tag cannot be merged into itself.')
    await store.batch(store.tags.mergeStatements({ from: from.name, into: into.name }))
    return { item: into, mergedFrom: from.name }
  }

  return {
    ensure,
    findByName,
    update,
    list: (): Promise<WithCount<Tag>[]> => store.tags.listWithCounts(),
  }
}

export type TagService = ReturnType<typeof createTagService>

/** A tag's key: trimmed and lowercase. */
export function normalizeTag(raw: string): string {
  const tag = raw.trim().toLowerCase()
  if (!slugify(tag)) throw new InputError('A tag needs at least one letter or digit.')
  if (tag.length > MAX_TAG_LENGTH) {
    throw new InputError(`Tag "${tag.slice(0, 20)}..." is over ${MAX_TAG_LENGTH} characters.`)
  }
  return tag
}
