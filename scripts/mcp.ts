// pnpm mcp: a thin MCP client that shows what a model sees from the local dev server.
//   pnpm mcp --list                  the instructions, then every tool's name, description, arguments
//   pnpm mcp <tool> '<json args>'    call one tool and print its text result
// MCP_URL overrides the endpoint (default http://localhost:8787/mcp).
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'

const DEFAULT_MCP_URL = 'http://localhost:8787/mcp'
const CLIENT_INFO = { name: 'mo-chi-cli', version: '0.0.0' }

const USAGE = `Usage:
  pnpm mcp --list                  instructions, then each tool's description and input schema
  pnpm mcp <tool> ['<json args>']  call one tool and print the text result
Environment: MCP_URL (default ${DEFAULT_MCP_URL})
`

const write = (text: string) => process.stdout.write(text)

// `pnpm mcp --list | head` closes the pipe early; that is not an error.
process.stdout.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EPIPE') process.exit(0)
  throw error
})

async function connect(url: string): Promise<Client> {
  const client = new Client(CLIENT_INFO)
  await client.connect(new StreamableHTTPClientTransport(new URL(url)))
  return client
}

async function list(client: Client) {
  write(`## instructions\n${client.getInstructions() ?? ''}\n`)
  const { tools } = await client.listTools()
  for (const tool of tools) {
    write(`\n## ${tool.name}\n${tool.description ?? ''}\n`)
    write(`input schema: ${JSON.stringify(tool.inputSchema)}\n`)
  }
  return 0
}

function parseArguments(raw: string | undefined): Record<string, unknown> {
  const parsed: unknown = JSON.parse(raw ?? '{}')
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('tool arguments must be a JSON object')
  }
  return Object.fromEntries(Object.entries(parsed))
}

async function call(client: Client, options: { tool: string; rawArgs: string | undefined }) {
  const result = await client.callTool({
    name: options.tool,
    arguments: parseArguments(options.rawArgs),
  })
  const content = Array.isArray(result.content) ? result.content : []
  const text = content.map((part) => (part.type === 'text' ? part.text : `[${part.type}]`))
  write(`${text.join('\n')}\n`)
  return result.isError ? 1 : 0
}

async function main(argv: string[]): Promise<number> {
  const [first, second] = argv
  if (first === undefined || first === '--help') {
    write(USAGE)
    return first === undefined ? 2 : 0
  }
  const client = await connect(process.env.MCP_URL ?? DEFAULT_MCP_URL)
  try {
    return first === '--list'
      ? await list(client)
      : await call(client, { tool: first, rawArgs: second })
  } finally {
    await client.close()
  }
}

process.exitCode = await main(process.argv.slice(2))
