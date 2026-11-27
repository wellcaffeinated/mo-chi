import { z } from 'zod'
import type { MomentUpdateInput, NewMomentInput } from '../contracts.ts'
import { json, type Route, route } from '../http.ts'
import type { MomentService } from '../services/moments.ts'
import { parseMomentQuery, parseWith, pathParam, readJsonBody } from './parse.ts'

const names = z.array(z.string()).optional()
const linkLists = z.strictObject({ people: names, moods: names, tags: names })

const newMomentSchema = z.strictObject({
  title: z.string(),
  date: z.string(),
  note: z.string().optional(),
  highlight: z.boolean().optional(),
  place: z.string().nullable().optional(),
  people: names,
  moods: names,
  tags: names,
})

const momentUpdateSchema = z.strictObject({
  title: z.string().optional(),
  date: z.string().optional(),
  note: z.string().optional(),
  highlight: z.boolean().optional(),
  place: z.string().nullable().optional(),
  people: names,
  moods: names,
  tags: names,
  add: linkLists.optional(),
  remove: linkLists.optional(),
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
