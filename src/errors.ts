// Errors a caller can fix. Handlers turn them into a 400/404 or an MCP isError result whose
// message says how to fix the call; anything else is a bug and becomes a generic 500.

export class InputError extends Error {
  override name = 'InputError'
}

export class NotFoundError extends InputError {
  override name = 'NotFoundError'
}
