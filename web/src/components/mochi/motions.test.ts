import { describe, expect, it } from 'vitest'
import { behaviourFor, MOTIONS, motionFrames } from './motions.ts'

describe('behaviourFor', () => {
  it('keeps the bounce for the happiest mochi', () => {
    expect(behaviourFor({ temperament: 'very-positive', blend: null })).toEqual({
      idles: ['leap'],
      tap: 'squish-bounce',
    })
    expect(behaviourFor({ temperament: 'very-negative', blend: null }).idles).toEqual([
      'sigh-heavy',
    ])
    expect(behaviourFor({ temperament: 'neutral', blend: null }).idles).toEqual(['blink'])
  })

  it('gives a mildly happy mochi a hop or a glance', () => {
    expect(behaviourFor({ temperament: 'positive', blend: null }).idles).toEqual([
      'hop',
      'glance',
      'glance-both',
    ])
  })

  it('lets a blend override the temperament', () => {
    expect(behaviourFor({ temperament: 'negative', blend: 'sad-nod' }).idles).toEqual(['nod'])
  })
})

describe('glance', () => {
  it('moves only the face, toward the side it is given', () => {
    expect(MOTIONS.glance.part).toBe('face')
    const shiftTo = (direction: -1 | 1) =>
      Number.parseFloat(
        String(motionFrames('glance', { size: 56, direction }).keyframes[1]?.translate),
      )
    expect(shiftTo(1)).toBeGreaterThan(0)
    expect(shiftTo(-1)).toBeLessThan(0)
  })
})

describe('glance-both', () => {
  it('looks to the given side first, then the other', () => {
    const shifts = motionFrames('glance-both', { size: 56, direction: -1 }).keyframes.map((frame) =>
      Number.parseFloat(String(frame.translate)),
    )
    expect(shifts[1]).toBeLessThan(0)
    expect(shifts[4]).toBeGreaterThan(0)
    expect(shifts.at(-1)).toBe(0)
  })
})

describe('nod', () => {
  it('moves only the face', () => {
    expect(MOTIONS.nod.part).toBe('face')
  })
})

describe('hop', () => {
  it('is a tiny, quick jump next to the leap', () => {
    const peak = (name: 'hop' | 'leap') =>
      Math.min(
        ...motionFrames(name, { size: 100 }).keyframes.map((frame) =>
          Number.parseFloat(String(frame.translate).split(' ')[1] ?? '0'),
        ),
      )
    expect(peak('hop')).toBeGreaterThan(peak('leap') / 4)
    expect(MOTIONS.hop.durationMs).toBeLessThan(MOTIONS.leap.durationMs / 2)
  })
})

describe('sigh', () => {
  it('returns to its usual shape without squashing past it', () => {
    for (const name of ['sigh', 'sigh-heavy'] as const) {
      const heights = motionFrames(name, { size: 56 }).keyframes.map((frame) =>
        Number(String(frame.scale).split(' ')[1]),
      )
      expect(Math.min(...heights), name).toBe(1)
      expect(heights.at(-1), name).toBe(1)
    }
  })
})

describe('leap', () => {
  const peak = (valence: number) =>
    -Math.min(
      ...motionFrames('leap', { size: 100, valence }).keyframes.map((frame) =>
        Number.parseFloat(String(frame.translate).split(' ')[1] ?? '0'),
      ),
    )

  it('is over sooner when it is lower', () => {
    const duration = (valence: number) =>
      motionFrames('leap', { size: 100, valence }).options.duration
    expect(duration(3)).toBeLessThan(duration(4))
    expect(duration(4)).toBeLessThan(duration(5))
    expect(duration(5)).toBe(MOTIONS.leap.durationMs)
  })

  it('leaps higher the happier the mochi', () => {
    expect(peak(3)).toBeLessThan(peak(4))
    expect(peak(4)).toBeLessThan(peak(5))
    expect(peak(3)).toBeCloseTo(40)
    expect(peak(5)).toBeCloseTo(90)
  })
})

describe('motionFrames', () => {
  it('leaps higher for a bigger mochi', () => {
    const peak = (size: number) =>
      Math.min(
        ...motionFrames('leap', { size }).keyframes.map((frame) =>
          Number.parseFloat(String(frame.translate).split(' ')[1] ?? '0'),
        ),
      )
    expect(peak(160)).toBeLessThan(peak(48))
    expect(peak(48)).toBeLessThan(-40)
  })

  it('scales the duration by the speed', () => {
    const tuned = motionFrames('hop', { tuning: { hop: { speed: 2, amount: 1 } }, size: 56 })
    expect(tuned.options.duration).toBe(MOTIONS.hop.durationMs / 2)
  })

  it('scales how far a motion goes by the amount', () => {
    const still = motionFrames('sway', { tuning: { sway: { speed: 1, amount: 0 } }, size: 56 })
    expect(still.keyframes.every((frame) => frame.rotate === '0deg')).toBe(true)
  })

  it('starts and ends every motion at rest, except the entrances', () => {
    for (const [name, motion] of Object.entries(MOTIONS)) {
      const frames = motion.keyframes(1, { size: 56, valence: null, direction: 1 })
      const last = frames.at(-1) ?? {}
      for (const value of [last.scale, last.translate, last.rotate].filter(Boolean)) {
        expect(['1 1', '0 0', '0deg'], name).toContain(value)
      }
    }
  })
})
