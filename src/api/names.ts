// People, places, moods and tags: list with counts, and update (rename, details, merge) by
// slug, or by text for a tag. One route pair per kind.
import { z } from 'zod'
import { json, type Route, route } from '../http.ts'
import type { Services } from '../services/index.ts'
import { parseWith, pathParam, readJsonBody } from './parse.ts'

const renameOrMerge = {
  newName: z.string().optional(),
  emoji: z.string().nullable().optional(),
  mergeInto: z.string().optional(),
}

const personUpdateSchema = z.strictObject({
  ...renameOrMerge,
  description: z.string().optional(),
})

const placeUpdateSchema = z.strictObject({
  ...renameOrMerge,
  description: z.string().optional(),
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
})

const moodUpdateSchema = z.strictObject({
  ...renameOrMerge,
  valence: z.number().nullable().optional(),
})

const tagUpdateSchema = z.strictObject(renameOrMerge)

export function createNameRoutes(services: Services): Route[] {
  const { people, places, moods, tags } = services
  return [
    route('GET', '/api/people', async () => json(await people.list())),
    route('GET', '/api/places', async () => json(await places.list())),
    route('GET', '/api/moods', async () => json(await moods.list())),
    route('GET', '/api/tags', async () => json(await tags.list())),
    route('PATCH', '/api/people/:name', async (request, context) => {
      const changes = parseWith(personUpdateSchema, await readJsonBody(request))
      return json(await people.update({ name: pathParam(context, 'name'), ...changes }))
    }),
    route('PATCH', '/api/places/:name', async (request, context) => {
      const changes = parseWith(placeUpdateSchema, await readJsonBody(request))
      return json(await places.update({ name: pathParam(context, 'name'), ...changes }))
    }),
    route('PATCH', '/api/moods/:name', async (request, context) => {
      const changes = parseWith(moodUpdateSchema, await readJsonBody(request))
      return json(await moods.update({ name: pathParam(context, 'name'), ...changes }))
    }),
    route('PATCH', '/api/tags/:name', async (request, context) => {
      const changes = parseWith(tagUpdateSchema, await readJsonBody(request))
      return json(await tags.update({ name: pathParam(context, 'name'), ...changes }))
    }),
  ]
}
