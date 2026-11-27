// Composition root: the only place that wires store -> services -> handlers together.
// A new feature adds its routes here; nothing else needs to change.
import { createApiRoutes } from './api/routes.ts'
import type { Authenticate } from './auth.ts'
import type { RuntimeDeps } from './deps.ts'
import { InputError, NotFoundError } from './errors.ts'
import { json, matchRoute, type PublicRoute, type Route, route, text } from './http.ts'
import type { Logger } from './log.ts'
import { createMcpRoutes } from './mcp/routes.ts'
import { createServices } from './services/index.ts'
import { createStore } from './store/index.ts'
import { createUploadRoutes } from './upload.ts'

export interface AppConfig {
  publicUrl: string
  maxUploadBytes: number
  uploadTokenTtlSeconds: number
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
  /** The daily cron job: deletes pending uploads a day old or more. Returns how many. */
  deleteStaleUploads: () => Promise<number>
}

export function createApp(deps: AppDeps): App {
  const store = createStore(deps.db)
  const services = createServices({
    store,
    runtime: deps.runtime,
    photos: deps.photos,
    limits: {
      maxUploadBytes: deps.config.maxUploadBytes,
      uploadTokenTtlSeconds: deps.config.uploadTokenTtlSeconds,
    },
  })
  // Served before `authenticate` runs: Access bypasses /u/*, so these have no identity.
  // Keep this list to routes that carry their own credential, like the upload token.
  const publicRoutes: PublicRoute[] = createUploadRoutes(services.attachments)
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
      const handle = async () => {
        const publicMatch = matchRoute(publicRoutes, request)
        if (publicMatch) return await publicMatch.handler(request, { params: publicMatch.params })
        const identity = await deps.authenticate(request)
        if (!identity) return text('Unauthorized', 401)
        const matched = matchRoute(routes, request)
        if (!matched) return text('Not found', 404)
        return await matched.handler(request, { identity, params: matched.params })
      }
      try {
        return await handle()
      } catch (error) {
        return errorResponse(error, { request, logger: deps.logger })
      }
    },
    deleteStaleUploads: async () => {
      const deleted = await services.attachments.deleteStalePending()
      deps.logger.info('deleted stale pending uploads', { deleted })
      return deleted
    },
  }
}

function errorResponse(error: unknown, context: { request: Request; logger: Logger }): Response {
  if (error instanceof NotFoundError) return json({ error: error.message }, { status: 404 })
  if (error instanceof InputError) return json({ error: error.message }, { status: 400 })
  context.logger.error('unhandled error', { url: context.request.url, error: String(error) })
  return text('Internal error', 500)
}
