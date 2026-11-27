// Tag identity: 'Maya', 'maya' and 'Mayá' are the same tag (plan section 5).
const COMBINING_MARKS = /\p{M}+/gu
const NON_SLUG_RUNS = /[^\p{L}\p{N}]+/gu
const EDGE_DASHES = /^-+|-+$/g

export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(COMBINING_MARKS, '')
    .toLowerCase()
    .replace(NON_SLUG_RUNS, '-')
    .replace(EDGE_DASHES, '')
}
