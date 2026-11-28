// Small, stable randomness: the same seed always gives the same numbers, so a mochi's quirks
// look the same every time it is drawn.

const FNV_OFFSET = 0x811c9dc5
const FNV_PRIME = 0x01000193

/** FNV-1a: a small stable hash of a string, for turning an id into a seed. */
export function hashSeed(text: string): number {
  let hash = FNV_OFFSET
  for (const character of text) {
    hash ^= character.codePointAt(0) ?? 0
    hash = Math.imul(hash, FNV_PRIME)
  }
  return hash >>> 0
}

/**
 * Mulberry32: a fast, good-enough generator of numbers in [0, 1).
 * https://gist.github.com/tommyettinger/46a874533244883189143505d203312c (public domain)
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}
