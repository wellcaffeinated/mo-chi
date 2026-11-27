import type { Counted, FindMomentsInput, NamedItem, Story } from '../contracts.ts'
import { InputError, NotFoundError } from '../errors.ts'
import { type MomentView, NAMED_KINDS, type NamedKind } from '../model.ts'
import type { MomentService } from './moments.ts'
import type { MoodService } from './moods.ts'
import type { PeopleService } from './people.ts'
import type { PlaceService } from './places.ts'
import type { TagService } from './tags.ts'

const OFTEN_WITH_LIMIT = 5
const PLACES_LIMIT = 5
// A story lists every moment; this only guards against a runaway page loop.
const STORY_PAGE_SIZE = 100

export function createStoryService(deps: {
  people: PeopleService
  places: PlaceService
  moods: MoodService
  tags: TagService
  moments: MomentService
}) {
  const { moments } = deps

  const FindSubject: Record<NamedKind, (name: string) => Promise<NamedItem>> = {
    person: async (name) => ({ kind: 'person', item: await deps.people.findByName(name) }),
    place: async (name) => ({ kind: 'place', item: await deps.places.findByName(name) }),
    mood: async (name) => ({ kind: 'mood', item: await deps.moods.findByName(name) }),
    tag: async (name) => ({ kind: 'tag', item: await deps.tags.findByName(name) }),
  }

  async function findSubject(name: string, kind?: NamedKind): Promise<NamedItem> {
    if (kind) return FindSubject[kind](name)
    const found = (
      await Promise.all(NAMED_KINDS.map((candidate) => findOrNull(FindSubject[candidate], name)))
    ).filter((subject) => subject !== null)
    const [only, ...others] = found
    if (!only) {
      throw new NotFoundError(
        `Nothing is named "${name}". Call list_names to see the names in use.`,
      )
    }
    if (others.length > 0) {
      const kinds = found.map((subject) => subject.kind).join(', ')
      throw new InputError(`"${name}" names several kinds (${kinds}). Pass kind.`)
    }
    return only
  }

  async function allMomentsOf(subject: NamedItem): Promise<MomentView[]> {
    const collected: MomentView[] = []
    let total = Number.POSITIVE_INFINITY
    while (collected.length < total) {
      const page = await moments.find({
        ...filterFor(subject),
        order: 'oldest',
        limit: STORY_PAGE_SIZE,
        offset: collected.length,
      })
      total = page.items.length === 0 ? collected.length : page.total
      collected.push(...page.items)
    }
    return collected
  }

  return {
    async story(name: string, kind?: NamedKind): Promise<Story> {
      const subject = await findSubject(name, kind)
      const all = await allMomentsOf(subject)
      const others = all.flatMap((moment) =>
        moment.people.filter(
          (person) => subject.kind !== 'person' || person.id !== subject.item.id,
        ),
      )
      const places = all.flatMap((moment) => moment.place ?? [])
      return {
        subject,
        count: all.length,
        first: all[0] ?? null,
        latest: all.at(-1) ?? null,
        oftenWith: mostCommon(others, OFTEN_WITH_LIMIT),
        places: subject.kind === 'place' ? [] : mostCommon(places, PLACES_LIMIT),
        moments: all,
      }
    },
  }
}

export type StoryService = ReturnType<typeof createStoryService>

function filterFor(subject: NamedItem): FindMomentsInput {
  const Filters: Record<NamedKind, FindMomentsInput> = {
    person: { people: [subject.item.name] },
    place: { place: subject.item.name },
    mood: { moods: [subject.item.name] },
    tag: { tags: [subject.item.name] },
  }
  return Filters[subject.kind]
}

async function findOrNull<T>(find: (name: string) => Promise<T>, name: string): Promise<T | null> {
  try {
    return await find(name)
  } catch (error) {
    if (error instanceof NotFoundError) return null
    throw error
  }
}

/** The items that appear most often, ties broken by name. */
export function mostCommon<T extends { id: string; name: string }>(
  items: T[],
  limit: number,
): Counted<T>[] {
  const counts = new Map<string, Counted<T>>()
  for (const item of items) {
    counts.set(item.id, { item, count: (counts.get(item.id)?.count ?? 0) + 1 })
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.item.name.localeCompare(b.item.name))
    .slice(0, limit)
}
