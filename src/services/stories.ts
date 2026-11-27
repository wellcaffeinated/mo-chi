import type { MomentView, Tag, TagKind } from '../model.ts'
import type { Store } from '../store/index.ts'
import type { CoTagCount } from '../store/tags.ts'
import type { MomentService } from './moments.ts'
import type { TagService } from './tags.ts'

const OFTEN_WITH_LIMIT = 5
const PLACES_LIMIT = 5
// A story lists every moment; this only guards against a runaway page loop.
const STORY_PAGE_SIZE = 100

export interface Story {
  tag: Tag
  count: number
  first: MomentView | null
  latest: MomentView | null
  /** People who share the most moments with this tag. No mood statistics (decision 7). */
  oftenWith: CoTagCount[]
  places: CoTagCount[]
  /** Oldest first. */
  moments: MomentView[]
}

export function createStoryService(deps: {
  store: Store
  tags: TagService
  moments: MomentService
}) {
  const { store, tags, moments } = deps

  async function allMomentsOf(tag: Tag): Promise<MomentView[]> {
    const collected: MomentView[] = []
    let total = Number.POSITIVE_INFINITY
    while (collected.length < total) {
      const page = await moments.find({
        [fieldFor(tag.kind)]: [tag.name],
        order: 'oldest',
        limit: STORY_PAGE_SIZE,
        offset: collected.length,
      })
      total = page.total
      collected.push(...page.items)
      if (page.items.length === 0) total = collected.length
    }
    return collected
  }

  return {
    async story(name: string, kind?: TagKind): Promise<Story> {
      const tag = await tags.findByName(name, kind)
      const [all, oftenWith, places] = await Promise.all([
        allMomentsOf(tag),
        store.tags.coOccurring({ tagId: tag.id, kind: 'person', limit: OFTEN_WITH_LIMIT }),
        tag.kind === 'place'
          ? Promise.resolve([])
          : store.tags.coOccurring({ tagId: tag.id, kind: 'place', limit: PLACES_LIMIT }),
      ])
      return {
        tag,
        count: all.length,
        first: all[0] ?? null,
        latest: all.at(-1) ?? null,
        oftenWith,
        places,
        moments: all,
      }
    },
  }
}

export type StoryService = ReturnType<typeof createStoryService>

const FIELD_FOR_KIND = {
  person: 'people',
  place: 'places',
  theme: 'themes',
} as const satisfies Record<TagKind, string>

function fieldFor(kind: TagKind) {
  return FIELD_FOR_KIND[kind]
}
