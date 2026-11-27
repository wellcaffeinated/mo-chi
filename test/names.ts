// Test builders for people, places, moods, tags and moments, with fixed ids and times.
import type { MomentView, Mood, Person, Place, Tag, Valence } from '../src/model.ts'
import { slugify } from '../src/services/slug.ts'

const CREATED_AT = '2026-11-28T02:14:09Z'

export function person(name: string, extra: Partial<Person> = {}): Person {
  const slug = slugify(name)
  return {
    id: `p_${slug}`,
    name,
    slug,
    description: '',
    emoji: null,
    createdAt: CREATED_AT,
    ...extra,
  }
}

export function place(name: string, extra: Partial<Place> = {}): Place {
  const slug = slugify(name)
  return {
    id: `l_${slug}`,
    name,
    slug,
    description: '',
    emoji: null,
    lat: null,
    lng: null,
    createdAt: CREATED_AT,
    ...extra,
  }
}

export function mood(
  name: string,
  valence: Valence | null = null,
  extra: Partial<Mood> = {},
): Mood {
  const slug = slugify(name)
  return { id: `f_${slug}`, name, slug, emoji: null, valence, createdAt: CREATED_AT, ...extra }
}

export function tag(name: string, emoji: string | null = null): Tag {
  return { name, emoji }
}

export const MAYA_MOMENT: MomentView = {
  id: 'm_7f3k2a9q',
  title: 'Met Maya at the climbing gym',
  occurredOn: '2019-03-14',
  note: 'Maya talked me into trying the purple route...',
  highlight: true,
  placeId: 'l_joe-rockheads',
  author: 'jasper@example.com',
  source: 'mcp',
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
  place: place('Joe Rockheads'),
  people: [person('Maya'), person('Jasper')],
  moods: [mood('excited', 4), mood('nervous', 2)],
  tags: [tag('climbing')],
  photos: [
    { id: 'a_x81kq2mz', caption: 'First time on the purple route', contentType: 'image/jpeg' },
    { id: 'a_y92lr3na', caption: '', contentType: 'image/jpeg' },
  ],
}

export const BARE_MOMENT: MomentView = {
  ...MAYA_MOMENT,
  id: 'm_bareaaaa',
  title: 'Quiet: a day',
  occurredOn: '2019',
  highlight: false,
  note: '',
  placeId: null,
  place: null,
  people: [],
  moods: [],
  tags: [],
  photos: [],
}
