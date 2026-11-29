// What the slip offers to pick from: the moods (with their valences), people, places and tags
// already in use, most used first. The form takes these as props, so the bench can feed it
// demo data and the app can feed it the API's lists.
import type { Groupable } from '../../lib/groups.ts'

export interface MoodChoice {
  name: string
  valence: number | null
  emoji?: string | null
}

export interface Suggestions {
  moods: readonly MoodChoice[]
  people: readonly string[]
  places: readonly string[]
  tags: readonly string[]
}

type MomentWithValences = Omit<Groupable, 'moods'> & {
  moods: readonly { name: string; valence: number | null }[]
}

/** Names by how often they appear, then alphabetically. */
function byUse(names: readonly string[]): string[] {
  const counts = new Map<string, number>()
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1)
  return [...counts.entries()]
    .toSorted(([nameA, a], [nameB, b]) => b - a || nameA.localeCompare(nameB))
    .map(([name]) => name)
}

export function suggestionsFromMoments(moments: readonly MomentWithValences[]): Suggestions {
  const moodNames = byUse(moments.flatMap((moment) => moment.moods.map((mood) => mood.name)))
  const valences = new Map(
    moments.flatMap((moment) => moment.moods.map((mood) => [mood.name, mood.valence] as const)),
  )
  return {
    moods: moodNames.map((name) => ({ name, valence: valences.get(name) ?? null })),
    people: byUse(moments.flatMap((moment) => moment.people)),
    places: byUse(moments.flatMap((moment) => (moment.place === null ? [] : [moment.place]))),
    tags: byUse(moments.flatMap((moment) => moment.tags)),
  }
}

/** A mood's valence by name (case does not matter), or null for one the app does not know. */
export function valenceLookup(moods: readonly MoodChoice[]): (name: string) => number | null {
  const byName = new Map(moods.map((mood) => [mood.name.toLowerCase(), mood.valence]))
  return (name) => byName.get(name.trim().toLowerCase()) ?? null
}
