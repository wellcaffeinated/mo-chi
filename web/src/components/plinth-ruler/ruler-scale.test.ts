import { describe, expect, it } from 'vitest'
import { createTimeTrack } from '../../lib/time-track.ts'
import { createRulerScale, nextMark, offsetForYear, screenFrame, yearTicks } from './ruler-scale.ts'

const SCALE = createRulerScale({ from: 2000, to: 2026.9, width: 300, padding: 10 })
const TRACK = createTimeTrack({
  firstYear: 2000,
  today: 2026.9,
  yearWidth: 1800,
  leadIn: 170,
  stillToCome: 360,
})

describe('createRulerScale', () => {
  it('puts the first year and today at the padded ends', () => {
    expect(SCALE.xOf(2000)).toBe(10)
    expect(SCALE.xOf(2026.9)).toBeCloseTo(290)
  })

  it('turns a point back into its year, kept between the first year and today', () => {
    expect(SCALE.yearAt(SCALE.xOf(2013.25))).toBeCloseTo(2013.25)
    expect(SCALE.yearAt(-50)).toBe(2000)
    expect(SCALE.yearAt(999)).toBe(2026.9)
  })
})

describe('yearTicks', () => {
  it('ticks every year from the first to this one', () => {
    const ticks = yearTicks(SCALE, { minLabelGap: 40 })
    expect(ticks.map((tick) => tick.year)).toEqual(
      Array.from({ length: 27 }, (_year, index) => 2000 + index),
    )
  })

  it('labels round years far enough apart', () => {
    // About 10.4 px a year: 5 years is 52 px, the first step past 40 px.
    const labelled = yearTicks(SCALE, { minLabelGap: 40 }).filter((tick) => tick.labelled)
    expect(labelled.map((tick) => tick.year)).toEqual([2000, 2005, 2010, 2015, 2020, 2025])
  })

  it('labels every year when there is room', () => {
    const short = createRulerScale({ from: 2024, to: 2026.9, width: 300, padding: 10 })
    expect(yearTicks(short, { minLabelGap: 30 }).every((tick) => tick.labelled)).toBe(true)
  })
})

describe('screenFrame', () => {
  it('spans the years on screen, at least `minWidth` wide', () => {
    const offset = TRACK.xOf(2010)
    const frame = screenFrame(SCALE, { track: TRACK, offset, viewWidth: 390, minWidth: 4 })
    expect(frame.left).toBeCloseTo(SCALE.xOf(2010))
    // 390 px of an 1800 px year is about 2 px on the ruler, so the frame keeps its minimum.
    expect(frame.width).toBe(4)
  })

  it('stays on the ruler over the blank silk before the first year', () => {
    const frame = screenFrame(SCALE, { track: TRACK, offset: 0, viewWidth: 390, minWidth: 4 })
    expect(frame.left).toBe(10)
  })
})

describe('offsetForYear', () => {
  it('puts the year in the middle of the screen', () => {
    expect(offsetForYear(TRACK, { year: 2010, viewWidth: 390 }) + 195).toBeCloseTo(TRACK.xOf(2010))
  })

  it('keeps to the ends of the track', () => {
    expect(offsetForYear(TRACK, { year: 1990, viewWidth: 390 })).toBe(0)
    expect(offsetForYear(TRACK, { year: 2040, viewWidth: 390 })).toBe(TRACK.width - 390)
  })
})

describe('nextMark', () => {
  const marks = [
    { id: 'c', year: 2015 },
    { id: 'a', year: 2005 },
    { id: 'b', year: 2010 },
  ]

  it('finds the next one later or earlier, in date order', () => {
    expect(nextMark(marks, { middle: 2008, direction: 1, within: 0.01 })?.id).toBe('b')
    expect(nextMark(marks, { middle: 2008, direction: -1, within: 0.01 })?.id).toBe('a')
  })

  it('skips the one already in the middle', () => {
    expect(nextMark(marks, { middle: 2010, direction: 1, within: 0.01 })?.id).toBe('c')
    expect(nextMark(marks, { middle: 2010, direction: -1, within: 0.01 })?.id).toBe('a')
  })

  it('finds nothing past the last one', () => {
    expect(nextMark(marks, { middle: 2015, direction: 1, within: 0.01 })).toBeUndefined()
  })
})
