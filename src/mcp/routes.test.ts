import { exports } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'

// The test config's PUBLIC_URL is https://HOST, so that is the only host /mcp accepts. A
// synthetic request carries no Host header, so the test sends one like the edge does.
const MCP_URL = 'https://host/mcp'

const HEADERS = {
  host: 'host',
  'content-type': 'application/json',
  accept: 'application/json, text/event-stream',
}

async function rpc(body: unknown, headers: Record<string, string> = {}) {
  return exports.default.fetch(MCP_URL, {
    method: 'POST',
    headers: { ...HEADERS, ...headers },
    body: JSON.stringify(body),
  })
}

/** The JSON-RPC message in a response that may be plain JSON or one SSE event. */
async function messageOf(response: Response) {
  const body = await response.text()
  const data = body.startsWith('{')
    ? body
    : body
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice('data:'.length))
        .join('')
  return JSON.parse(data) as { result?: Record<string, unknown> }
}

describe('/mcp', () => {
  it('initializes with the instructions', async () => {
    const response = await rpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'test', version: '0' },
      },
    })
    expect(response.status).toBe(200)
    const { result } = await messageOf(response)
    expect(result?.instructions).toContain('only when the person asks you to record it')
  })

  it('lists every tool except upload_attachment', async () => {
    const response = await rpc(
      { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
      { 'mcp-protocol-version': '2025-06-18' },
    )
    expect(response.status).toBe(200)
    const { result } = await messageOf(response)
    const tools = result?.tools as { name: string }[]
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      'add_moment',
      'find_moments',
      'get_story',
      'list_tags',
      'update_moment',
      'update_tag',
    ])
  })
})
