import { describe, expect, it } from 'vitest'
import { bumpKeyframes, fallKeyframes, retractStyle, singleBump } from './sign-swing.ts'

const tiltOf = (transform: unknown) =>
  Number.parseFloat(String(transform).split('rotateX(')[1] ?? '')
const numberAfter = (css: string, name: string) => Number.parseFloat(css.split(`${name}(`)[1] ?? '')

describe('fallKeyframes', () => {
  const frames = fallKeyframes({ dropPx: 30, tiltDegrees: 8, perspectivePx: 700 })

  it('falls from above, unseen, and ends at rest in its place', () => {
    expect(frames[0]).toMatchObject({
      opacity: 0,
      transform: 'perspective(700px) translateY(-30.0px) rotateX(0.00deg) scaleY(1.000)',
    })
    expect(frames.at(-1)).toMatchObject({
      opacity: 1,
      transform: 'perspective(700px) translateY(0.0px) rotateX(0.00deg) scaleY(1.000)',
    })
  })

  it('swings its bottom out once after it lands, and only then', () => {
    expect(frames.map((frame) => tiltOf(frame.transform))).toEqual([0, 0, 8, 0])
  })
})

describe('singleBump', () => {
  it('rises to 1 at its peak and falls back to 0', () => {
    expect(singleBump(0, 0.2)).toBe(0)
    expect(singleBump(0.2, 0.2)).toBe(1)
    expect(singleBump(1, 0.2)).toBe(0)
    for (const t of [0.05, 0.1, 0.4, 0.7, 0.95]) {
      expect(singleBump(t, 0.2)).toBeGreaterThan(0)
      expect(singleBump(t, 0.2)).toBeLessThan(1)
    }
  })
})

describe('bumpKeyframes', () => {
  it('pushes the bottom back, the other way from the fall, once, and returns to rest', () => {
    const tilts = bumpKeyframes({ tiltDegrees: 12, perspectivePx: 700 }).map((frame) =>
      tiltOf(frame.transform),
    )
    expect(tilts[0]).toBeCloseTo(0)
    expect(tilts.at(-1)).toBeCloseTo(0)
    expect(Math.min(...tilts)).toBeCloseTo(-12, 0)
    expect(tilts.every((tilt) => tilt <= 0)).toBe(true)
  })
})

describe('retractStyle', () => {
  const retract = { pullPx: 10, risePx: 40, perspectivePx: 700 }

  it('starts at rest, is pulled down, then shoots up rolled away and unseen', () => {
    expect(numberAfter(retractStyle(0, retract), 'translateY')).toBe(0)
    expect(numberAfter(retractStyle(0.32, retract), 'translateY')).toBe(10)
    const gone = retractStyle(1, retract)
    expect(numberAfter(gone, 'translateY')).toBe(-40)
    expect(numberAfter(gone, 'scaleY')).toBeCloseTo(0.04)
    expect(gone).toContain('opacity: 0.000')
  })
})
