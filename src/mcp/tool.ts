// What every tool shares: a name, a description, a zod input schema, and a handler that turns
// service errors into tool results a model can act on.
import type { CallToolResult } from '@modelcontextprotocol/server'
import { z } from 'zod'
import { InputError } from '../errors.ts'
import type { Logger } from '../log.ts'

export interface Tool {
  name: string
  description: string
  inputSchema: z.ZodObject
  /** Validates the raw arguments, runs the tool and always returns a result, never throws. */
  handle: (rawArgs: unknown) => Promise<CallToolResult>
}

export interface ToolSpec<Shape extends z.ZodRawShape> {
  name: string
  description: string
  inputSchema: z.ZodObject<Shape>
  /** Returns the markdown text of the result. May throw InputError. */
  run: (args: z.output<z.ZodObject<Shape>>) => Promise<string>
}

const GENERIC_ERROR =
  'Something went wrong on the server. Try again; if it keeps failing, tell Jasper.'

export function defineTool<Shape extends z.ZodRawShape>(
  spec: ToolSpec<Shape>,
  options: { logger: Logger },
): Tool {
  return {
    name: spec.name,
    description: spec.description,
    inputSchema: spec.inputSchema,
    handle: async (rawArgs) => {
      try {
        const args = spec.inputSchema.parse(rawArgs ?? {})
        return textResult(await spec.run(args))
      } catch (error) {
        return errorResult(error, { tool: spec.name, logger: options.logger })
      }
    },
  }
}

function textResult(text: string): CallToolResult {
  return { content: [{ type: 'text', text }] }
}

function errorResult(error: unknown, context: { tool: string; logger: Logger }): CallToolResult {
  if (error instanceof InputError) return failure(error.message)
  if (error instanceof z.ZodError) return failure(describeInvalidArguments(error))
  context.logger.error('mcp tool failed', { tool: context.tool, error: String(error) })
  return failure(GENERIC_ERROR)
}

function failure(message: string): CallToolResult {
  return { content: [{ type: 'text', text: message }], isError: true }
}

function describeInvalidArguments(error: z.ZodError): string {
  const problems = error.issues.map((issue) => {
    const where = issue.path.length ? `${issue.path.join('.')}: ` : ''
    return `${where}${issue.message}`
  })
  return `Invalid arguments. ${problems.join('; ')}`
}
