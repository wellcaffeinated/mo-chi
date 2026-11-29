import { describe, expect, it } from 'vitest'
import { bumpKeyframes, fallKeyframes } from './sign-swing.ts'

describe('fallKeyframes', () => {
  const frames = fallKeyframes({ dropPx: 30, tiltDegrees: 8, perspectivePx: 700 })

  it('falls from above, unseen, and ends at rest in its place', () => {
    expect(frames[0]).toMatchObject({
      opacity: 0,
      transform: 'perspective(700px) translateY(-30.0px) rotateX(0.00deg)',
    })
    expect(frames.at(-1)).toMatchObject({
      opacity: 1,
      transform: 'perspective(700px) translateY(0.0px) rotateX(0.00deg)',
    })
  })

  it('swings its bottom out once after it lands, and only then', () => {
    const tilts = frames.map((frame) =>
      Number.parseFloat(String(frame.transform).split('rotateX(')[1] ?? ''),
    )
    expect(tilts).toEqual([0, 0, 8, 0])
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
