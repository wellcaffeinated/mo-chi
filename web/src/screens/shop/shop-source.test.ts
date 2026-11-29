import { describe, expect, it } from 'vitest'
import { blankDraft } from '../../components/add-mochi/mochi-draft.ts'
import { DEMO_MOMENTS } from '../../lib/demo-life.ts'
import { createDemoSource } from './shop-source.ts'

const TODAY = new Date(2026, 10, 29)

describe('createDemoSource', () => {
  it('starts with the demo life', () => {
    expect(createDemoSource().moments).toBe(DEMO_MOMENTS)
  })

  it('turns a slip into a moment, trimmed, with the known moods given their valence', () => {
    const source = createDemoSource()
    const moment = source.add({
      ...blankDraft(TODAY),
      title: '  Ramen with Sam ',
      moods: ['happy', 'wistful'],
      people: ['Sam'],
      place: 'Kinton',
      tags: ['food'],
    })
    expect(moment).toMatchObject({
      title: 'Ramen with Sam',
      date: '2026-11-29',
      people: ['Sam'],
      place: 'Kinton',
      tags: ['food'],
    })
    expect(moment.moods).toEqual([
      { name: 'happy', valence: 4 },
      { name: 'wistful', valence: null },
    ])
  })

  it('gives every added moment a fresh id, apart from the ones it started with', () => {
    const source = createDemoSource()
    const ids = [source.add(blankDraft(TODAY)).id, source.add(blankDraft(TODAY)).id]
    expect(new Set(ids).size).toBe(2)
    expect(ids.some((id) => DEMO_MOMENTS.some((moment) => moment.id === id))).toBe(false)
  })

  it('keeps the slip photos preview urls for the details sheet', () => {
    const photo = {
      status: 'ready' as const,
      id: 'p1',
      filename: 'a.jpg',
      blob: new Blob(['x']),
      previewUrl: 'blob:preview-1',
    }
    const moment = createDemoSource().add({
      ...blankDraft(TODAY),
      title: 'Pictures',
      photos: [photo],
    })
    expect(moment.photos.map((shown) => shown.url)).toEqual(['blob:preview-1'])
  })

  it('does not change the moments it started with', () => {
    const source = createDemoSource({ moments: [] })
    source.add(blankDraft(TODAY))
    expect(source.moments).toEqual([])
  })
})
