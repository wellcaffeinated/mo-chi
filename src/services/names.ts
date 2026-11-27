// People, places and moods are created the first time a moment names them. Names match by
// slug, so "Maya" and "maya" are one person and the first spelling stays the display name.
import { InputError } from '../errors.ts'
import { slugify } from './slug.ts'

const MAX_NAME_LENGTH = 80

export interface NamedLookup {
  findBySlugs: (slugs: string[]) => Promise<{ slug: string }[]>
}

export interface EnsuredNames {
  /** Insert-if-missing statements, to batch with the statements that link them. */
  statements: D1PreparedStatement[]
  /** Names that did not exist before, so a misspelling is visible to the caller. */
  created: string[]
  /** One slug per distinct input name, in input order. */
  slugs: string[]
}

export async function ensureNames(options: {
  names: string[]
  lookup: NamedLookup
  /** Builds the insert for a missing name. */
  insert: (name: { name: string; slug: string }) => D1PreparedStatement
}): Promise<EnsuredNames> {
  const named = uniqueBySlug(options.names.map(normalizeName))
  const slugs = named.map((entry) => entry.slug)
  const existing = new Set((await options.lookup.findBySlugs(slugs)).map((row) => row.slug))
  const missing = named.filter((entry) => !existing.has(entry.slug))
  return {
    statements: missing.map(options.insert),
    created: missing.map((entry) => entry.name),
    slugs,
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

function uniqueBySlug<T extends { slug: string }>(entries: T[]): T[] {
  return [...new Map(entries.map((entry) => [entry.slug, entry] as const)).values()]
}
