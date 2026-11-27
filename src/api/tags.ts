import { z } from 'zod'
import { json, type Route, route } from '../http.ts'
import type { TagService } from '../services/tags.ts'
import { namedKindSchema, parseWith, pathParam, readJsonBody } from './parse.ts'

const tagUpdateSchema = z.strictObject({
  newName: z.string().optional(),
  description: z.string().optional(),
  emoji: z.string().nullable().optional(),
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  mergeInto: z.string().optional(),
})

const tagListQuerySchema = z.strictObject({ kind: namedKindSchema.optional() })

export function createTagRoutes(tags: TagService): Route[] {
  return [
    route('GET', '/api/tags', async (request) => {
      const query = Object.fromEntries(new URL(request.url).searchParams)
      const { kind } = parseWith(tagListQuerySchema, query)
      return json(await tags.list(kind))
    }),
    route('PATCH', '/api/tags/:kind/:slug', async (request, context) => {
      const kind = parseWith(namedKindSchema, context.params.kind)
      const changes = parseWith(tagUpdateSchema, await readJsonBody(request))
      return json(await tags.update({ kind, name: pathParam(context, 'slug'), ...changes }))
    }),
  ]
}
