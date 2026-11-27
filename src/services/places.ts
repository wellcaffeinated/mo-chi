import type { PlaceUpdateInput } from '../contracts.ts'
import type { RuntimeDeps } from '../deps.ts'
import { InputError } from '../errors.ts'
import type { Place } from '../model.ts'
import { definedOnly } from '../objects.ts'
import type { Store } from '../store/index.ts'
import { assertDescription, createNamedService } from './names.ts'

const MAX_LATITUDE = 90
const MAX_LONGITUDE = 180

export function createPlaceService(deps: { store: Store; runtime: RuntimeDeps }) {
  const { store, runtime } = deps
  return createNamedService<Place, PlaceUpdateInput>({
    kind: 'place',
    store: store.places,
    batch: store.batch,
    newItem: ({ name, slug }) => ({
      id: runtime.ids('l'),
      name,
      slug,
      description: '',
      emoji: null,
      lat: null,
      lng: null,
      createdAt: runtime.clock.now(),
    }),
    applyDetails: (place, input) =>
      assertCoordinates({
        ...place,
        ...definedOnly({
          description:
            input.description === undefined ? undefined : assertDescription(input.description),
          emoji: input.emoji,
          lat: input.lat,
          lng: input.lng,
        }),
      }),
  })
}

export type PlaceService = ReturnType<typeof createPlaceService>

function assertCoordinates(place: Place): Place {
  if ((place.lat === null) !== (place.lng === null)) {
    throw new InputError('Give lat and lng together, or clear both with null.')
  }
  if (place.lat !== null && Math.abs(place.lat) > MAX_LATITUDE) {
    throw new InputError(`lat ${place.lat} is outside -${MAX_LATITUDE} to ${MAX_LATITUDE}.`)
  }
  if (place.lng !== null && Math.abs(place.lng) > MAX_LONGITUDE) {
    throw new InputError(`lng ${place.lng} is outside -${MAX_LONGITUDE} to ${MAX_LONGITUDE}.`)
  }
  return place
}
