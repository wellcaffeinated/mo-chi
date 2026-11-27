import { McpServer } from '@modelcontextprotocol/server'
import { SERVER_INSTRUCTIONS } from './rules.ts'
import { createTools, type ToolDeps } from './tools.ts'

const SERVER_INFO = { name: 'mo-chi', version: '0.1.0' }

/** A fresh server for one request: stateless, so nothing is kept between calls. */
export function createMcpServer(deps: ToolDeps): McpServer {
  const server = new McpServer(SERVER_INFO, { instructions: SERVER_INSTRUCTIONS })
  for (const tool of createTools(deps)) {
    server.registerTool(
      tool.name,
      { description: tool.description, inputSchema: tool.inputSchema },
      (args) => tool.handle(args),
    )
  }
  return server
}
