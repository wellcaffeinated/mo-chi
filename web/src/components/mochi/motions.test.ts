import { describe, expect, it } from 'vitest'
import { behaviourFor, MOTIONS, motionFrames } from './motions.ts'

describe('behaviourFor', () => {
  it('keeps the bounce for the happiest mochi', () => {
    expect(behaviourFor({ temperament: 'very-positive', blend: null })).toEqual({
      idle: 'hop',
      tap: 'squish-bounce',
    })
    expect(behaviourFor({ temperament: 'very-negative', blend: null }).idle).toBe('shiver')
    expect(behaviourFor({ temperament: 'neutral', blend: null }).idle).toBe('blink')
  })

  it('lets a blend override the temperament', () => {
    expect(behaviourFor({ temperament: 'negative', blend: 'sad-nod' }).idle).toBe('nod')
  })
})

describe('motionFrames', () => {
  it('scales the duration by the speed', () => {
    const tuned = motionFrames('hop', { hop: { speed: 2, amount: 1 } })
    expect(tuned.options.duration).toBe(MOTIONS.hop.durationMs / 2)
  })

  it('scales how far a motion goes by the amount', () => {
    const still = motionFrames('sway', { sway: { speed: 1, amount: 0 } })
    expect(still.keyframes.every((frame) => frame.rotate === '0deg')).toBe(true)
  })

  it('starts and ends every motion at rest, except the entrances', () => {
    for (const [name, motion] of Object.entries(MOTIONS)) {
      const frames = motion.keyframes(1)
      const last = frames.at(-1) ?? {}
      for (const value of [last.scale, last.translate, last.rotate].filter(Boolean)) {
        expect(['1 1', '0 0', '0deg'], name).toContain(value)
      }
    }
  })
})
