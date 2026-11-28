// Idle motions at random times: now and then one mochi among those on screen does its idle
// motion, so the case never moves all at once (design brief, "The mochi").

export interface IdleScheduler {
  /** Adds a mochi's idle motion; the returned function removes it. */
  add: (playIdle: () => void) => () => void
  stop: () => void
}

// Method syntax, so the browser's own timers fit without a cast.
interface Timers {
  setTimeout(callback: () => void, delay: number): unknown
  clearTimeout(handle: unknown): void
}

// The wait between idle motions varies from half to one and a half times the mean.
const SHORTEST_WAIT_SHARE = 0.5

export function createIdleScheduler(options: {
  meanIntervalMs: number
  random: () => number
  timers?: Timers
}): IdleScheduler {
  const { meanIntervalMs, random } = options
  const timers = options.timers ?? globalThis
  const members = new Set<() => void>()
  let handle: unknown = null

  function scheduleNext() {
    const wait = meanIntervalMs * (SHORTEST_WAIT_SHARE + random())
    handle = timers.setTimeout(playOne, wait)
  }

  function playOne() {
    const chosen = [...members][Math.floor(random() * members.size)]
    chosen?.()
    scheduleNext()
  }

  scheduleNext()

  return {
    add(playIdle) {
      members.add(playIdle)
      return () => members.delete(playIdle)
    },
    stop() {
      timers.clearTimeout(handle)
      members.clear()
    },
  }
}
