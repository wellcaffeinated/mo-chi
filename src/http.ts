// Small response helpers and the route table type shared by every handler module.
import type { Identity } from './auth.ts'

/** What a route that runs without a signed-in caller gets. */
export interface PublicRouteContext {
  params: Record<string, string | undefined>
}

export interface RouteContext extends PublicRouteContext {
  identity: Identity
}

export type Handler<Context = RouteContext> = (
  request: Request,
  context: Context,
) => Promise<Response>

export interface Route<Context = RouteContext> {
  method: string
  pattern: URLPattern
  handler: Handler<Context>
}

/** A route the app serves without checking who is calling (its own secret is the credential). */
export type PublicRoute = Route<PublicRouteContext>

export function route<Context = RouteContext>(
  method: string,
  pathname: string,
  handler: Handler<Context>,
): Route<Context> {
  return { method, pattern: new URLPattern({ pathname }), handler }
}

export function json(body: unknown, init?: ResponseInit): Response {
  return Response.json(body, init)
}

export function text(body: string, status = 200): Response {
  return new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } })
}

export interface MatchedRoute<Context = RouteContext> {
  handler: Handler<Context>
  params: Record<string, string | undefined>
}

export function matchRoute<Context = RouteContext>(
  routes: Route<Context>[],
  request: Request,
): MatchedRoute<Context> | null {
  for (const candidate of routes) {
    if (candidate.method !== request.method) continue
    const match = candidate.pattern.exec(request.url)
    if (match) return { handler: candidate.handler, params: match.pathname.groups }
  }
  return null
}
