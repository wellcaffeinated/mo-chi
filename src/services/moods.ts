import type { MoodUpdateInput } from '../contracts.ts'
import type { RuntimeDeps } from '../deps.ts'
import { InputError } from '../errors.ts'
import { type Mood, VALENCE_MAX, VALENCE_MIN, type Valence } from '../model.ts'
import { definedOnly } from '../objects.ts'
import type { Store } from '../store/index.ts'
import { createNamedService } from './names.ts'

const VALENCES = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5] as const satisfies Valence[]

export function createMoodService(deps: { store: Store; runtime: RuntimeDeps }) {
  const { store, runtime } = deps
  return createNamedService<Mood, MoodUpdateInput>({
    kind: 'mood',
    store: store.moods,
    batch: store.batch,
    newItem: ({ name, slug }) => ({
      id: runtime.ids('f'),
      name,
      slug,
      emoji: null,
      valence: null,
      createdAt: runtime.clock.now(),
    }),
    applyDetails: (mood, input) => ({
      ...mood,
      ...definedOnly({
        emoji: input.emoji,
        valence: input.valence == null ? input.valence : assertValence(input.valence),
      }),
    }),
  })
}

export type MoodService = ReturnType<typeof createMoodService>

function assertValence(valence: number): Valence {
  const match = VALENCES.find((candidate) => candidate === valence)
  if (match === undefined) {
    throw new InputError(
      `Valence is a whole number from ${VALENCE_MIN} (very negative) to +${VALENCE_MAX} (very positive).`,
    )
  }
  return match
}
