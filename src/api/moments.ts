import { z } from 'zod'
import type { MomentUpdateInput, NewMomentInput } from '../contracts.ts'
import { json, type Route, route } from '../http.ts'
import type { MomentService } from '../services/moments.ts'
import { namedKindSchema, parseMomentQuery, parseWith, pathParam, readJsonBody } from './parse.ts'

const tagInputSchema = z.union([
  z.string(),
  z.strictObject({ name: z.string(), lat: z.number().optional(), lng: z.number().optional() }),
])

const tagFields = {
  people: z.array(tagInputSchema).optional(),
  places: z.array(tagInputSchema).optional(),
  themes: z.array(tagInputSchema).optional(),
}

const tagRefSchema = z.strictObject({ kind: namedKindSchema, name: z.string() })

const newMomentSchema = z.strictObject({
  title: z.string(),
  date: z.string(),
  endsOn: z.string().nullable().optional(),
  note: z.string().optional(),
  mood: z.number().nullable().optional(),
  highlight: z.boolean().optional(),
  ...tagFields,
})

const momentUpdateSchema = z.strictObject({
  title: z.string().optional(),
  date: z.string().optional(),
  endsOn: z.string().nullable().optional(),
  note: z.string().optional(),
  mood: z.number().nullable().optional(),
  highlight: z.boolean().optional(),
  ...tagFields,
  addTags: z.array(tagRefSchema).optional(),
  removeTags: z.array(tagRefSchema).optional(),
})

export function createMomentRoutes(moments: MomentService): Route[] {
  return [
    route('GET', '/api/moments', async (request) => {
      const input = parseMomentQuery(new URL(request.url).searchParams)
      return json(await moments.find(input))
    }),
    route('GET', '/api/moments/years', async (request) => {
      const input = parseMomentQuery(new URL(request.url).searchParams)
      return json(await moments.yearCounts(input))
    }),
    route('GET', '/api/moments/:id', async (_request, context) =>
      json(await moments.get(pathParam(context, 'id'))),
    ),
    route('POST', '/api/moments', async (request, { identity }) => {
      const input: NewMomentInput = parseWith(newMomentSchema, await readJsonBody(request))
      const result = await moments.add(input, { email: identity.email, source: 'web' })
      return json(result, { status: 201 })
    }),
    route('PATCH', '/api/moments/:id', async (request, context) => {
      const input: MomentUpdateInput = parseWith(momentUpdateSchema, await readJsonBody(request))
      return json(await moments.update(pathParam(context, 'id'), input))
    }),
    route('DELETE', '/api/moments/:id', async (_request, context) => {
      await moments.remove(pathParam(context, 'id'))
      return new Response(null, { status: 204 })
    }),
  ]
}
