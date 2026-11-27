// Small facts the detail page derives from a moment.

/** "robin@example.com" -> "Robin"; an author without an @ is used as it is. */
export function authorName(author: string): string {
  const name = author.split('@')[0] ?? author
  return name.charAt(0).toUpperCase() + name.slice(1)
}
