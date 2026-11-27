export type PathParams = Record<string, string>

/** Matches '/moments/:id' against '/moments/m_abc'; null when it does not match. */
export function matchPath(pattern: string, pathname: string): PathParams | null {
  const patternParts = splitPath(pattern)
  const pathParts = splitPath(pathname)
  if (patternParts.length !== pathParts.length) return null
  const params: PathParams = {}
  for (const [index, part] of patternParts.entries()) {
    const actual = pathParts[index] ?? ''
    if (part.startsWith(':')) {
      params[part.slice(1)] = decodeURIComponent(actual)
    } else if (part !== actual) {
      return null
    }
  }
  return params
}

function splitPath(path: string): string[] {
  return path.split('/').filter(Boolean)
}
