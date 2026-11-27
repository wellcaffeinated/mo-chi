// Composition root: the only place that wires store -> services -> handlers together.
// Features add their routes here; nothing else needs to change for a new feature.
import type { Authenticate } from './auth.ts'
import type { RuntimeDeps } from './deps.ts'
import { json, matchRoute, type Route, route, text } from './http.ts'
import type { Logger } from './log.ts'

export interface AppDeps {
  db: D1Database
  photos: R2Bucket
  authenticate: Authenticate
  runtime: RuntimeDeps
  logger: Logger
}

export interface App {
  fetch: (request: Request) => Promise<Response>
}

export function createApp(deps: AppDeps): App {
  const routes: Route[] = [
    route('GET', '/healthz', async (_request, { identity }) =>
      json({ ok: true, email: identity.email }),
    ),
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
        deps.logger.error('unhandled error', { url: request.url, error: String(error) })
        return text('Internal error', 500)
      }
    },
  }
}
