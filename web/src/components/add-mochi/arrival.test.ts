import { describe, expect, it } from 'vitest'
import {
  type ArrivalActions,
  arrivalOffset,
  DEFAULT_ARRIVAL_TIMES,
  fallDuration,
  glideDuration,
  planArrival,
  runArrival,
  shelfIndexOf,
} from './arrival.ts'

const TIMES = DEFAULT_ARRIVAL_TIMES
const MOMENT = { id: 'm', moods: [], tags: ['trip', 'food'], people: [], place: null }

describe('glideDuration', () => {
  it('grows with the distance and stays under a second', () => {
    const short = glideDuration(200, TIMES)
    const middling = glideDuration(1500, TIMES)
    const far = glideDuration(40_000, TIMES)
    expect(short).toBeLessThan(middling)
    expect(middling).toBeLessThan(far)
    expect(far).toBe(TIMES.glideMaxMs)
    expect(far).toBeLessThan(1000)
  })

  it('is the same either way, and nothing when there is nowhere to go', () => {
    expect(glideDuration(-900, TIMES)).toBe(glideDuration(900, TIMES))
    expect(glideDuration(0, TIMES)).toBe(0)
  })
})

describe('fallDuration', () => {
  it('is longer for a higher fall, by the square root', () => {
    const base = fallDuration(260, 1)
    expect(fallDuration(1040, 1)).toBe(base * 2)
    expect(fallDuration(0, 1)).toBe(0)
  })

  it('is shorter when faster', () => {
    expect(fallDuration(260, 2)).toBe(fallDuration(260, 1) / 2)
  })
})

describe('arrivalOffset', () => {
  const view = { todayX: 5000, todayFromLeft: 160, viewWidth: 390, maxOffset: 5300 }

  it('puts today where today sits when the mochi is seen there', () => {
    expect(arrivalOffset({ ...view, momentX: 4990 })).toBe(4840)
  })

  it('puts a past mochi in the middle of the screen', () => {
    expect(arrivalOffset({ ...view, momentX: 2000 })).toBe(1805)
  })

  it('stays inside the case at both ends', () => {
    expect(arrivalOffset({ ...view, momentX: 50 })).toBe(0)
    expect(arrivalOffset({ ...view, momentX: 5290, maxOffset: 4000 })).toBe(4000)
  })
})

describe('shelfIndexOf', () => {
  it('is the first shelf the moment belongs to, in the shelves order', () => {
    expect(shelfIndexOf('tags', ['a', 'food', 'trip'], MOMENT)).toBe(1)
  })

  it('finds the none shelf for a moment without any', () => {
    expect(shelfIndexOf('people', ['Sam', ''], MOMENT)).toBe(1)
  })

  it('is -1 in "all" mode, or when no shelf is there', () => {
    expect(shelfIndexOf('all', ['food'], MOMENT)).toBe(-1)
    expect(shelfIndexOf('tags', ['other'], MOMENT)).toBe(-1)
  })
})

const VIEW = {
  momentX: 5000,
  todayX: 5000,
  todayFromLeft: 160,
  offset: 1000,
  viewWidth: 390,
  maxOffset: 5300,
  shelfIndex: 2,
  rollMs: 260,
  times: TIMES,
}

describe('planArrival', () => {
  it('glides to today, rolls the shelf and drops', () => {
    const plan = planArrival({ ...VIEW, reduceMotion: false })
    expect(plan.offsetTarget).toBe(4840)
    expect(plan.glideMs).toBe(TIMES.glideMaxMs)
    expect(plan.shelfIndex).toBe(2)
    expect(plan.drops).toBe(true)
    expect(plan.fallMs).toBe(fallDuration(TIMES.dropHeight, TIMES.dropSpeed))
  })

  it('has no shelf to roll in "all" mode', () => {
    expect(planArrival({ ...VIEW, shelfIndex: -1, reduceMotion: false }).shelfIndex).toBeNull()
  })

  it('jumps there with reduced motion: no glide, no pause, no drop', () => {
    const plan = planArrival({ ...VIEW, reduceMotion: true })
    expect(plan.offsetTarget).toBe(4840)
    expect(plan).toMatchObject({
      formCloseMs: 0,
      glideMs: 0,
      rollMs: 0,
      dropDelayMs: 0,
      drops: false,
    })
  })
})

function recorder(options: { cancelAfter?: string } = {}) {
  const log: string[] = []
  let cancelled = false
  const note = (entry: string) => {
    log.push(entry)
    if (entry === options.cancelAfter) cancelled = true
  }
  const actions: ArrivalActions = {
    closeForm: () => note('close'),
    glideTo: (offset, ms) => note(`glide ${offset} ${ms}`),
    rollToShelf: (index) => note(`roll ${index}`),
    drop: async (fall) => note(`drop ${fall.height}`),
    appear: () => note('appear'),
    select: () => note('select'),
  }
  const wait = async (ms: number) => note(`wait ${ms}`)
  return { log, actions, wait, isCancelled: () => cancelled }
}

describe('runArrival', () => {
  it('closes, glides and rolls together, pauses, drops, then selects', async () => {
    const run = recorder()
    const plan = planArrival({ ...VIEW, reduceMotion: false })
    const result = await runArrival({ plan, ...run })
    expect(result).toBe('done')
    expect(run.log).toEqual([
      'close',
      `wait ${TIMES.formCloseMs}`,
      `glide 4840 ${plan.glideMs}`,
      'roll 2',
      `wait ${plan.glideMs}`,
      `wait ${TIMES.dropDelayMs}`,
      `drop ${TIMES.dropHeight}`,
      'select',
    ])
  })

  it('just appears with reduced motion', async () => {
    const run = recorder()
    const plan = planArrival({ ...VIEW, reduceMotion: true })
    await runArrival({ plan, ...run })
    expect(run.log).toContain('appear')
    expect(run.log.some((entry) => entry.startsWith('drop'))).toBe(false)
    expect(run.log.at(-1)).toBe('select')
  })

  it('waits for the roll when it is longer than the glide, and skips it in "all" mode', async () => {
    const short = recorder()
    const near = { ...VIEW, offset: 4838, rollMs: 260 }
    await runArrival({ plan: planArrival({ ...near, reduceMotion: false }), ...short })
    expect(short.log).toContain('wait 260')

    const all = recorder()
    await runArrival({
      plan: planArrival({ ...near, shelfIndex: -1, reduceMotion: false }),
      ...all,
    })
    expect(all.log.some((entry) => entry.startsWith('roll'))).toBe(false)
  })

  it('stops where it was cancelled', async () => {
    const run = recorder({ cancelAfter: 'close' })
    const result = await runArrival({ plan: planArrival({ ...VIEW, reduceMotion: false }), ...run })
    expect(result).toBe('cancelled')
    expect(run.log).toEqual(['close', `wait ${TIMES.formCloseMs}`])
  })
})
