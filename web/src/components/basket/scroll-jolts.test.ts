import { describe, expect, it } from 'vitest'
import { createScrollJolts } from './scroll-jolts.ts'

function createFrames() {
  let queued: (() => void) | null = null
  return {
    requestFrame: (frame: () => void) => {
      queued = frame
      return 1
    },
    cancelFrame: () => {
      queued = null
    },
    run: () => {
      const frame = queued
      queued = null
      frame?.()
    },
    isWaiting: () => queued !== null,
  }
}

describe('createScrollJolts', () => {
  it('jolts on changes in speed, not on a steady glide, and stops when still', () => {
    const frames = createFrames()
    const jolts: number[] = []
    let scrollTop = 0
    const tracker = createScrollJolts({
      read: () => scrollTop,
      onjolt: (jolt) => jolts.push(jolt),
      ...frames,
    })
    tracker.wake()
    for (const position of [10, 20, 30, 30, 30, 30]) {
      scrollTop = position
      frames.run()
    }
    expect(jolts).toEqual([10, -10])
    expect(frames.isWaiting()).toBe(false)
  })

  it('jolts on a single jump after the wall has been still', () => {
    const frames = createFrames()
    const jolts: number[] = []
    let scrollTop = 0
    const tracker = createScrollJolts({
      read: () => scrollTop,
      onjolt: (jolt) => jolts.push(jolt),
      ...frames,
    })
    tracker.wake()
    frames.run()
    scrollTop = 40
    tracker.wake()
    frames.run()
    expect(jolts).toEqual([40])
  })

  it('ignores tiny jolts, and wakes only once', () => {
    const frames = createFrames()
    const jolts: number[] = []
    let scrollTop = 0
    const tracker = createScrollJolts({
      read: () => scrollTop,
      onjolt: (jolt) => jolts.push(jolt),
      smallest: 2,
      ...frames,
    })
    tracker.wake()
    tracker.wake()
    scrollTop = 1
    frames.run()
    expect(jolts).toEqual([])
    tracker.stop()
    expect(frames.isWaiting()).toBe(false)
  })
})
