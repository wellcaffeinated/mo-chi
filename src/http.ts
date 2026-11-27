// Small response helpers and the route table type shared by every handler module.
import type { Identity } from './auth.ts'

export interface RouteContext {
  identity: Identity
  params: Record<string, string | undefined>
}

export type Handler = (request: Request, context: RouteContext) => Promise<Response>

export interface Route {
  method: string
  pattern: URLPattern
  handler: Handler
}

export function route(method: string, pathname: string, handler: Handler): Route {
  return { method, pattern: new URLPattern({ pathname }), handler }
}

export function json(body: unknown, init?: ResponseInit): Response {
  return Response.json(body, init)
}

export function text(body: string, status = 200): Response {
  return new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } })
}

export interface MatchedRoute {
  handler: Handler
  params: Record<string, string | undefined>
}

export function matchRoute(routes: Route[], request: Request): MatchedRoute | null {
  for (const candidate of routes) {
    if (candidate.method !== request.method) continue
    const match = candidate.pattern.exec(request.url)
    if (match) return { handler: candidate.handler, params: match.pathname.groups }
  }
  return null
}
