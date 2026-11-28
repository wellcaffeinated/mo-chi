import { describe, expect, it } from 'vitest'
import { behaviourFor, glanceToward, MOTIONS, motionFrames, sideOfGlance } from './motions.ts'

describe('behaviourFor', () => {
  it('keeps the bounce for the happiest mochi', () => {
    expect(behaviourFor({ temperament: 'very-positive', blend: null })).toEqual({
      idles: ['leap'],
      tap: ['face-lift', 'wobble'],
      closesEyesOnTap: true,
      glances: false,
    })
    expect(behaviourFor({ temperament: 'very-negative', blend: null }).idles).toEqual([
      'sigh-heavy',
    ])
    expect(behaviourFor({ temperament: 'neutral', blend: null }).idles).toEqual(['blink'])
  })

  it('gives a mildly happy mochi a hop, and glances on their own clock', () => {
    expect(behaviourFor({ temperament: 'positive', blend: null })).toMatchObject({
      idles: ['hop'],
      glances: true,
    })
  })

  it('gives sad mochi a squish and shiver when tapped, neutral ones a plain squish', () => {
    expect(behaviourFor({ temperament: 'negative', blend: null }).tap).toEqual(['squish-shiver'])
    expect(behaviourFor({ temperament: 'very-negative', blend: null }).tap).toEqual([
      'squish-shiver',
    ])
    expect(behaviourFor({ temperament: 'neutral', blend: null }).tap).toEqual(['squish'])
  })

  it('lets a blend override the temperament', () => {
    expect(behaviourFor({ temperament: 'negative', blend: 'sad-nod' }).idles).toEqual(['nod'])
  })
})

describe('glances', () => {
  it('move only the face, each toward its own side', () => {
    expect(MOTIONS['glance-left'].part).toBe('face')
    const shiftOf = (name: 'glance-left' | 'glance-right') =>
      Number.parseFloat(String(motionFrames(name, { size: 56 }).keyframes[1]?.translate))
    expect(shiftOf('glance-right')).toBeGreaterThan(0)
    expect(shiftOf('glance-left')).toBeLessThan(0)
  })

  it('map to and from their sides', () => {
    expect(glanceToward(-1)).toBe('glance-left')
    expect(sideOfGlance('glance-right')).toBe(1)
    expect(sideOfGlance('hop')).toBeNull()
  })
})

describe('squish-shiver', () => {
  it('stays squished the whole time it shivers', () => {
    const frames = motionFrames('squish-shiver', { size: 56 }).keyframes
    const shivering = frames.filter((frame) => String(frame.translate) !== '0 0')
    expect(shivering.length).toBeGreaterThan(4)
    expect(new Set(shivering.map((frame) => frame.scale)).size).toBe(1)
    expect(shivering[0]?.scale).not.toBe('1 1')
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
      const frames = motion.keyframes(1, { size: 56, valence: null })
      const last = frames.at(-1) ?? {}
      for (const value of [last.scale, last.translate, last.rotate].filter(Boolean)) {
        expect(['1 1', '0 0', '0deg'], name).toContain(value)
      }
    }
  })
})
