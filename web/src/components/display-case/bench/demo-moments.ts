// The demo life (fixtures/demo-life.json) as the case needs it, so the bench shows a real
// spread of moments across the years without the API.
import demoLife from '../../../../../fixtures/demo-life.json'
import type { FeltMood } from '../../../lib/feeling.ts'
import type { Groupable } from '../../../lib/groups.ts'

export interface DemoMoment extends Groupable {
  title: string
  date: string
  moods: (FeltMood & { name: string })[]
  note: string
  photos: { caption: string }[]
  highlight: boolean
}

// The starter moods' valences (migrations/0001_init.sql and 0002), which the fixture leaves out,
// then the fixture's own moods.
const STARTER_VALENCES = {
  happy: 4,
  excited: 4,
  content: 2,
  calm: 1,
  tired: -1,
  anxious: -2,
  sad: -3,
  scared: -5,
}
const VALENCE_OF = new Map<string, number | null>([
  ...Object.entries(STARTER_VALENCES),
  ...demoLife.moods.map(
    (mood) => [mood.name, 'valence' in mood ? (mood.valence ?? null) : null] as const,
  ),
])

export const DEMO_MOMENTS: readonly DemoMoment[] = demoLife.moments.map((moment, index) => ({
  id: `demo-${index}`,
  title: moment.title,
  date: moment.date,
  moods: (moment.moods ?? []).map((name) => ({ name, valence: VALENCE_OF.get(name) ?? null })),
  tags: moment.tags ?? [],
  people: moment.people ?? [],
  note: moment.note ?? '',
  photos: (moment.photos ?? []).map((photo) => ({ caption: photo.caption ?? '' })),
  highlight: 'highlight' in moment && moment.highlight === true,
  place: 'place' in moment && typeof moment.place === 'string' ? moment.place : null,
}))
