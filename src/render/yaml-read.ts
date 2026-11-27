// Reading YAML from an export: a real parser, then a schema, with errors written for a person.
import { parse } from 'yaml'
import type { z } from 'zod'
import { InputError } from '../errors.ts'

export function readYaml<T extends z.ZodType>(text: string, schema: T): z.output<T> {
  const value = parseYaml(text)
  const result = schema.safeParse(value)
  if (result.success) return result.data
  throw new InputError(describeIssues(result.error))
}

function parseYaml(text: string): unknown {
  try {
    return parse(text)
  } catch (error) {
    const reason = error instanceof Error ? error.message.split('\n')[0] : 'unreadable'
    throw new InputError(`Not valid YAML: ${reason}`)
  }
}

function describeIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) =>
      issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message,
    )
    .join('; ')
}
