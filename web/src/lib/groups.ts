// Moments grouped by mood, tag, person or place: the shelves of the journey (never by
// mood: the mochi's colour already shows it) and the baskets. Biggest group first, the "none" group last (design brief, "Journey interactions").
// A moment sits in every group it belongs to.

export type GroupKind = 'moods' | 'tags' | 'people' | 'places'

/** The fields a moment is grouped by. */
export interface Groupable {
  id: string
  moods: readonly { name: string }[]
  tags: readonly string[]
  people: readonly string[]
  place: string | null
}

export interface Group<Moment extends Groupable> {
  /** The tag text, person or place name; '' for the "none" group. */
  key: string
  label: string
  isNone: boolean
  moments: readonly Moment[]
}

export const NONE_LABELS = {
  moods: 'no mood',
  tags: 'no tag',
  people: 'just me',
  places: 'no place',
} as const satisfies Record<GroupKind, string>

const KEYS_OF = {
  moods: (moment: Groupable) => moment.moods.map((mood) => mood.name),
  tags: (moment: Groupable) => moment.tags,
  people: (moment: Groupable) => moment.people,
  places: (moment: Groupable) => (moment.place === null ? [] : [moment.place]),
} as const satisfies Record<GroupKind, (moment: Groupable) => readonly string[]>

const LABEL_OF = {
  moods: (key: string) => key,
  tags: (key: string) => `#${key}`,
  people: (key: string) => key,
  places: (key: string) => key,
} as const satisfies Record<GroupKind, (key: string) => string>

const NONE_KEY = ''

/** The groups of a kind a moment belongs to: its tags, people, place or mood names. */
export function groupKeysOf(kind: GroupKind, moment: Groupable): readonly string[] {
  return KEYS_OF[kind](moment)
}

export function groupMoments<Moment extends Groupable>(
  kind: GroupKind,
  moments: readonly Moment[],
): Group<Moment>[] {
  const byKey = new Map<string, Moment[]>()
  for (const moment of moments) {
    const keys = groupKeysOf(kind, moment)
    for (const key of keys.length > 0 ? keys : [NONE_KEY]) {
      byKey.set(key, [...(byKey.get(key) ?? []), moment])
    }
  }
  return [...byKey.entries()]
    .map(([key, members]) => toGroup(kind, key, members))
    .toSorted(biggestFirstNoneLast)
}

function toGroup<Moment extends Groupable>(
  kind: GroupKind,
  key: string,
  moments: Moment[],
): Group<Moment> {
  const isNone = key === NONE_KEY
  return { key, label: isNone ? NONE_LABELS[kind] : LABEL_OF[kind](key), isNone, moments }
}

function biggestFirstNoneLast(left: Group<Groupable>, right: Group<Groupable>) {
  if (left.isNone !== right.isNone) return left.isNone ? 1 : -1
  return right.moments.length - left.moments.length || left.label.localeCompare(right.label)
}
