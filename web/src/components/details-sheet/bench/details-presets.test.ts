import { describe, expect, it } from 'vitest'
import type { SheetMoment } from '../details-lines.ts'
import { noteNeedsMore } from '../details-lines.ts'
import { NO_VARIATION, PRESETS, varied } from './details-presets.ts'

const MOMENT: SheetMoment = {
  id: 'm',
  title: 'T',
  date: '2026-02-14',
  moods: [],
  note: 'Original.',
  photos: [{ caption: 'first' }],
  highlight: false,
  people: ['Ngozi Okafor'],
  place: 'Halifax',
  tags: ['x'],
}

describe('varied', () => {
  it('changes nothing without a variation', () => {
    expect(varied(MOMENT, NO_VARIATION)).toEqual(MOMENT)
  })
  it('builds notes, photos, people, place, highlight and dates without touching the original', () => {
    const copy = structuredClone(MOMENT)
    expect(noteNeedsMore(varied(MOMENT, { ...NO_VARIATION, note: 'long' }).note)).toBe(true)
    expect(varied(MOMENT, { ...NO_VARIATION, note: 'none' }).note).toBe('')
    const ten = varied(MOMENT, { ...NO_VARIATION, photoCount: 10 }).photos
    expect(ten).toHaveLength(10)
    expect(ten[0]?.caption).toBe('first')
    expect(varied(MOMENT, { ...NO_VARIATION, photoCount: 0 }).photos).toEqual([])
    const crowd = varied(MOMENT, { ...NO_VARIATION, manyPeople: true }).people
    expect(crowd.length).toBeGreaterThan(5)
    expect(new Set(crowd).size).toBe(crowd.length)
    expect(varied(MOMENT, { ...NO_VARIATION, noPlace: true }).place).toBeNull()
    expect(varied(MOMENT, { ...NO_VARIATION, highlight: true }).highlight).toBe(true)
    expect(varied(MOMENT, { ...NO_VARIATION, impreciseDate: 'month' }).date).toBe('2026-02')
    expect(varied(MOMENT, { ...NO_VARIATION, impreciseDate: 'year' }).date).toBe('2026')
    expect(MOMENT).toEqual(copy)
  })
  it('has uniquely named presets', () => {
    expect(new Set(PRESETS.map((preset) => preset.name)).size).toBe(PRESETS.length)
  })
})
