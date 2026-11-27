import type { RandomBytes } from './deps.ts'

// Lowercase RFC 4648 base32 alphabet: no 0/1/8/9, so ids read unambiguously.
const BASE32_ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567'
const ID_LENGTH = 8

export type IdPrefix = 'm' | 'p' | 'l' | 'f' | 'a'

export type IdGenerator = (prefix: IdPrefix) => string

export function createIdGenerator(randomBytes: RandomBytes): IdGenerator {
  return (prefix) => {
    const bytes = randomBytes(ID_LENGTH)
    const chars = Array.from(bytes, (byte) => BASE32_ALPHABET[byte % BASE32_ALPHABET.length])
    return `${prefix}_${chars.join('')}`
  }
}
