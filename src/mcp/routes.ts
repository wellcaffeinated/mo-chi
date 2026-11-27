// MCP endpoint (plan section 7). Thin tool handlers over services, markdown out.
import type { Route } from '../http.ts'
import type { Services } from '../services/index.ts'

export interface McpOptions {
  publicUrl: string
}

export function createMcpRoutes(_services: Services, _options: McpOptions): Route[] {
  return []
}
