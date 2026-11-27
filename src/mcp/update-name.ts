// update_name takes every field of every kind; this checks the fields fit the kind and calls
// that kind's service.
import { InputError } from '../errors.ts'
import type { NamedKind } from '../model.ts'
import { renderNameUpdate } from '../render/index.ts'
import type { Services } from '../services/index.ts'

export interface UpdateNameInput {
  kind: NamedKind
  name: string
  newName?: string
  description?: string
  emoji?: string | null
  lat?: number | null
  lng?: number | null
  valence?: number | null
  mergeInto?: string
}

const DETAIL_FIELDS = ['description', 'lat', 'lng', 'valence'] as const

const KINDS_FOR_FIELD = {
  description: ['person', 'place'],
  lat: ['place'],
  lng: ['place'],
  valence: ['mood'],
} as const satisfies Record<(typeof DETAIL_FIELDS)[number], readonly NamedKind[]>

const UPDATE_BY_KIND: Record<
  NamedKind,
  (services: Services, input: UpdateNameInput) => Promise<string>
> = {
  person: async (services, input) => {
    const { item, mergedFrom } = await services.people.update(input)
    return renderNameUpdate({ kind: 'person', item }, mergedFrom)
  },
  place: async (services, input) => {
    const { item, mergedFrom } = await services.places.update(input)
    return renderNameUpdate({ kind: 'place', item }, mergedFrom)
  },
  mood: async (services, input) => {
    const { item, mergedFrom } = await services.moods.update(input)
    return renderNameUpdate({ kind: 'mood', item }, mergedFrom)
  },
  tag: async (services, input) => {
    const { item, mergedFrom } = await services.tags.update(input)
    return renderNameUpdate({ kind: 'tag', item }, mergedFrom)
  },
}

export async function updateName(services: Services, input: UpdateNameInput): Promise<string> {
  assertFieldsFitKind(input)
  return UPDATE_BY_KIND[input.kind](services, input)
}

function assertFieldsFitKind(input: UpdateNameInput) {
  for (const field of DETAIL_FIELDS) {
    const kinds: readonly NamedKind[] = KINDS_FOR_FIELD[field]
    if (input[field] !== undefined && !kinds.includes(input.kind)) {
      throw new InputError(`${field} is only for ${kinds.join(' and ')}, not a ${input.kind}.`)
    }
  }
}
