// The runtime effects every service may need, injected so tests and the demo seed can
// replace them with deterministic versions.
import { createIdGenerator, type IdGenerator } from './ids.ts'

export interface Clock {
  /** The current time as an ISO 8601 UTC string, e.g. '2026-11-28T02:14:09.000Z'. */
  now: () => string
}

export type RandomBytes = (length: number) => Uint8Array

export interface RuntimeDeps {
  clock: Clock
  ids: IdGenerator
  randomBytes: RandomBytes
}

export const systemClock: Clock = { now: () => new Date().toISOString() }

export const cryptoRandomBytes: RandomBytes = (length) =>
  crypto.getRandomValues(new Uint8Array(length))

export function createRuntimeDeps(): RuntimeDeps {
  return {
    clock: systemClock,
    ids: createIdGenerator(cryptoRandomBytes),
    randomBytes: cryptoRandomBytes,
  }
}

/** A clock that starts at `start` and advances one second per call. */
export function createSteppingClock(start: string): Clock {
  const SecondMs = 1000
  let next = Date.parse(start)
  return {
    now: () => {
      const current = new Date(next).toISOString()
      next += SecondMs
      return current
    },
  }
}

/** Deterministic bytes from a 32-bit seed (mulberry32), for tests and the demo seed. */
export function createSeededRandomBytes(seed: number): RandomBytes {
  let state = seed >>> 0
  const nextByte = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) & 0xff
  }
  return (length) => Uint8Array.from({ length }, nextByte)
}

export function createSeededDeps(options: { seed: number; start: string }): RuntimeDeps {
  const randomBytes = createSeededRandomBytes(options.seed)
  return {
    clock: createSteppingClock(options.start),
    ids: createIdGenerator(randomBytes),
    randomBytes,
  }
}
