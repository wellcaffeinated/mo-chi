import { describe, expect, it } from 'vitest'
import { bumpKeyframes, fallKeyframes, retractStyle } from './sign-swing.ts'

const tiltOf = (transform: unknown) =>
  Number.parseFloat(String(transform).split('rotateX(')[1] ?? '')
const riseOf = (css: string) => Number.parseFloat(css.split('translateY(')[1] ?? '')

describe('fallKeyframes', () => {
  const frames = fallKeyframes({ dropPx: 30, tiltDegrees: 10, perspectivePx: 700 })

  it('falls from above, unseen, and ends at rest in its place', () => {
    expect(frames[0]).toMatchObject({
      opacity: 0,
      transform: 'perspective(700px) translateY(-30.0px) rotateX(10.00deg)',
    })
    expect(frames.at(-1)).toMatchObject({
      opacity: 1,
      transform: 'perspective(700px) translateY(0.0px) rotateX(0.00deg)',
    })
  })

  it('falls with its bottom out, swings it back against the wall and bounces off a little', () => {
    const tilts = frames.filter((frame) => frame.transform).map((frame) => tiltOf(frame.transform))
    expect(tilts).toEqual([10, 10, 0, 1.2, 0])
  })

  it('is fully in sight almost at once', () => {
    const seen = frames.find((frame) => frame.opacity === 1)
    expect(seen?.offset).toBeLessThan(0.1)
  })
})

describe('bumpKeyframes', () => {
  it('swings the way it is knocked first, dies away and comes to rest', () => {
    const frames = bumpKeyframes({ degrees: 3, direction: -1 })
    expect(frames.map((frame) => frame.transform)).toEqual([
      'rotate(0.00deg)',
      'rotate(-3.00deg)',
      'rotate(1.50deg)',
      'rotate(-0.54deg)',
      'rotate(0.00deg)',
    ])
  })
})

describe('retractStyle', () => {
  const retract = { pullPx: 10, risePx: 120 }

  it('is pulled down, then goes straight up and out of sight, never turning', () => {
    expect(riseOf(retractStyle(0, retract))).toBe(0)
    expect(riseOf(retractStyle(0.3, retract))).toBe(10)
    const gone = retractStyle(1, retract)
    expect(riseOf(gone)).toBe(-120)
    expect(gone).toContain('opacity: 0.000')
    for (const progress of [0.1, 0.5, 0.9]) {
      expect(retractStyle(progress, retract)).not.toMatch(/rotate|scale|perspective/)
    }
  })
})
