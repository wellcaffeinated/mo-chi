// Request parsing at the API boundary: zod failures become InputErrors with readable messages.
import { z } from 'zod'
import { InputError } from '../errors.ts'
import type { RouteContext } from '../http.ts'
import { TAG_KINDS } from '../model.ts'
import type { FindMomentsInput } from '../services/moments.ts'

export function zodMessage(error: z.ZodError): string {
  return error.issues
    .map((issue) =>
      issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message,
    )
    .join('; ')
}

export function parseWith<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value)
  if (!result.success) throw new InputError(zodMessage(result.error))
  return result.data
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    throw new InputError('The request body must be valid JSON.')
  }
}

export function pathParam(context: RouteContext, name: string): string {
  const value = context.params[name]
  if (!value) throw new InputError(`Missing ${name} in the path.`)
  return decodeURIComponent(value)
}

export const tagKindSchema = z.enum(TAG_KINDS)

const wholeNumber = z
  .string()
  .regex(/^-?\d+$/, 'must be a whole number')
  .transform(Number)

const booleanText = z.enum(['true', 'false']).transform((value) => value === 'true')

const momentQuerySchema = z.strictObject({
  text: z.string().optional(),
  people: z.array(z.string()).optional(),
  places: z.array(z.string()).optional(),
  themes: z.array(z.string()).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  mood: wholeNumber.optional(),
  highlight: booleanText.optional(),
  order: z.enum(['newest', 'oldest']).optional(),
  limit: wholeNumber.optional(),
  offset: wholeNumber.optional(),
})

const REPEATABLE_PARAMS = ['people', 'places', 'themes']

/** Repeatable params arrive as arrays, everything else as its first value. */
function queryToObject(params: URLSearchParams): Record<string, string | string[]> {
  const entries = [...new Set(params.keys())].map((key) => [
    key,
    REPEATABLE_PARAMS.includes(key) ? params.getAll(key) : (params.get(key) ?? ''),
  ])
  return Object.fromEntries(entries)
}

export function parseMomentQuery(params: URLSearchParams): FindMomentsInput {
  return parseWith(momentQuerySchema, queryToObject(params))
}
