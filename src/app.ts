// Composition root: the only place that wires store -> services -> handlers together.
// A new feature adds its routes here; nothing else needs to change.
import { createApiRoutes } from './api/routes.ts'
import type { Authenticate } from './auth.ts'
import type { RuntimeDeps } from './deps.ts'
import { InputError, NotFoundError } from './errors.ts'
import { json, matchRoute, type Route, route, text } from './http.ts'
import type { Logger } from './log.ts'
import { createMcpRoutes } from './mcp/routes.ts'
import { createServices } from './services/index.ts'
import { createStore } from './store/index.ts'

export interface AppConfig {
  publicUrl: string
  maxUploadBytes: number
}

export interface AppDeps {
  db: D1Database
  photos: R2Bucket
  authenticate: Authenticate
  runtime: RuntimeDeps
  logger: Logger
  config: AppConfig
}

export interface App {
  fetch: (request: Request) => Promise<Response>
}

export function createApp(deps: AppDeps): App {
  const store = createStore(deps.db)
  const services = createServices({
    store,
    runtime: deps.runtime,
    photos: deps.photos,
    limits: { maxUploadBytes: deps.config.maxUploadBytes },
  })
  const routes: Route[] = [
    route('GET', '/healthz', async (_request, { identity }) =>
      json({ ok: true, email: identity.email }),
    ),
    route('GET', '/api/me', async (_request, { identity }) => json({ email: identity.email })),
    ...createApiRoutes(services),
    ...createMcpRoutes(services, { publicUrl: deps.config.publicUrl, logger: deps.logger }),
  ]

  return {
    fetch: async (request) => {
      const identity = await deps.authenticate(request)
      if (!identity) return text('Unauthorized', 401)
      const matched = matchRoute(routes, request)
      if (!matched) return text('Not found', 404)
      try {
        return await matched.handler(request, { identity, params: matched.params })
      } catch (error) {
        return errorResponse(error, { request, logger: deps.logger })
      }
    },
  }
}

function errorResponse(error: unknown, context: { request: Request; logger: Logger }): Response {
  if (error instanceof NotFoundError) return json({ error: error.message }, { status: 404 })
  if (error instanceof InputError) return json({ error: error.message }, { status: 400 })
  context.logger.error('unhandled error', { url: context.request.url, error: String(error) })
  return text('Internal error', 500)
}
