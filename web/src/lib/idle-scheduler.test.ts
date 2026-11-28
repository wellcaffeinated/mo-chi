import { describe, expect, it } from 'vitest'
import { createIdleScheduler } from './idle-scheduler.ts'
import { createSeededRandom } from './seeded-random.ts'

function createFakeTimers() {
  const pending: { callback: () => void; delay: number }[] = []
  return {
    pending,
    setTimeout: (callback: () => void, delay: number) => pending.push({ callback, delay }),
    clearTimeout: () => pending.splice(0),
    runNext: () => pending.shift()?.callback(),
  }
}

describe('createIdleScheduler', () => {
  it('plays one member per tick and waits around the mean between ticks', () => {
    const timers = createFakeTimers()
    const scheduler = createIdleScheduler({
      meanIntervalMs: 1000,
      random: createSeededRandom(1),
      timers,
    })
    const played: string[] = []
    scheduler.add(() => played.push('a'))
    scheduler.add(() => played.push('b'))
    for (const _tick of Array.from({ length: 20 })) {
      const delay = timers.pending[0]?.delay ?? 0
      expect(delay).toBeGreaterThanOrEqual(500)
      expect(delay).toBeLessThan(1500)
      timers.runNext()
    }
    expect(played).toHaveLength(20)
    expect(new Set(played)).toEqual(new Set(['a', 'b']))
  })

  it('stops playing a removed member, and stops entirely on stop', () => {
    const timers = createFakeTimers()
    const scheduler = createIdleScheduler({ meanIntervalMs: 10, random: () => 0, timers })
    let plays = 0
    const remove = scheduler.add(() => {
      plays += 1
    })
    timers.runNext()
    remove()
    timers.runNext()
    expect(plays).toBe(1)
    scheduler.stop()
    expect(timers.pending).toHaveLength(0)
  })
})
