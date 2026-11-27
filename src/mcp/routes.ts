// MCP endpoint (plan section 7). Thin tool handlers over services, markdown out.
import { createMcpHandler } from 'agents/mcp/server'
import type { Route } from '../http.ts'
import { type Handler, route } from '../http.ts'
import type { Logger } from '../log.ts'
import type { Services } from '../services/index.ts'
import { createMcpServer } from './server.ts'

export interface McpOptions {
  publicUrl: string
  logger: Logger
}

const MCP_PATH = '/mcp'
const MCP_METHODS = ['GET', 'POST', 'DELETE', 'OPTIONS'] as const

export function createMcpRoutes(services: Services, options: McpOptions): Route[] {
  const allowedHostnames = [new URL(options.publicUrl).hostname, 'localhost']
  const handle: Handler = (request, { identity }) => {
    const author = { email: identity.email, source: 'mcp' } as const
    const handler = createMcpHandler(
      () =>
        createMcpServer({
          services,
          author,
          logger: options.logger,
          publicUrl: options.publicUrl,
        }),
      { route: MCP_PATH, allowedHostnames },
    )
    return handler.fetch(request)
  }
  return MCP_METHODS.map((method) => route(method, MCP_PATH, handle))
}
