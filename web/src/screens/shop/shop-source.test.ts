import { describe, expect, it } from 'vitest'
import type { NewMomentInput } from '../../../../src/contracts.ts'
import { blankDraft, type DraftPhoto } from '../../components/add-mochi/mochi-draft.ts'
import type { FindMomentsInput, MomentView, Mood, Page, WithCount } from '../../lib/api.ts'
import { DEMO_MOMENTS } from '../../lib/demo-life.ts'
import {
  createApiSource,
  createDemoSource,
  momentToShopMoment,
  type ShopApi,
} from './shop-source.ts'

const TODAY = new Date(2026, 10, 29)

const ready = (id: string): DraftPhoto => ({
  status: 'ready',
  id,
  filename: `${id}.jpg`,
  blob: new Blob([id], { type: 'image/jpeg' }),
  previewUrl: `blob:${id}`,
})

// ---- the API's moments, as fixtures ----

function viewMoment(overrides: Partial<MomentView> = {}): MomentView {
  return {
    id: 'm1',
    title: 'A mochi',
    occurredOn: '2026-11-01',
    note: 'A few lines.',
    highlight: false,
    placeId: null,
    author: 'jasper@example.com',
    source: 'web',
    createdAt: '2026-11-02T10:00:00Z',
    updatedAt: '2026-11-02T10:00:00Z',
    place: null,
    people: [],
    moods: [],
    tags: [],
    photos: [],
    ...overrides,
  }
}

/** A fake api that records its calls in order, and can be told which ones fail. */
function fakeApi(
  options: {
    pages?: Page<MomentView>[]
    failCreate?: number
    failUploads?: Record<string, number>
    momentsById?: Record<string, MomentView>
    moods?: WithCount<Mood>[]
  } = {},
) {
  const calls: string[] = []
  const finds: FindMomentsInput[] = []
  const created: NewMomentInput[] = []
  let createFailures = options.failCreate ?? 0
  let asked = 0
  let made = 0
  const uploadFailures = { ...options.failUploads }
  const api = {
    findMoments: async (input: FindMomentsInput) => {
      finds.push(input)
      asked += 1
      return options.pages?.[asked - 1] ?? { items: [], total: 0, offset: 0 }
    },
    addMoment: async (input: NewMomentInput) => {
      calls.push(`create ${input.title}`)
      if (createFailures > 0) {
        createFailures -= 1
        throw new Error('The server is asleep.')
      }
      made += 1
      created.push(input)
      return { moment: { id: `moment-${made}` } }
    },
    uploadPhoto: async (momentId: string, photo: { filename: string }) => {
      calls.push(`upload ${momentId} ${photo.filename}`)
      const left = uploadFailures[photo.filename] ?? 0
      if (left > 0) {
        uploadFailures[photo.filename] = left - 1
        throw new Error('Upload broke.')
      }
    },
    getMoment: async (id: string) => {
      calls.push(`fetch ${id}`)
      const moment = options.momentsById?.[id]
      if (!moment) throw new Error('Gone.')
      return moment
    },
    listMoods: async () => options.moods ?? [],
    listPeople: async () => [],
    listPlaces: async () => [],
    listTags: async () => [],
  } satisfies ShopApi
  return { api, calls, finds, created }
}

describe('createDemoSource', () => {
  it('loads the demo life at once', async () => {
    expect(await createDemoSource().load()).toBe(DEMO_MOMENTS)
  })

  it('turns a slip into an added moment, trimmed, with the known moods given their valence', async () => {
    const result = await createDemoSource().add({
      ...blankDraft(TODAY),
      title: '  Ramen with Sam ',
      moods: ['happy', 'wistful'],
      people: ['Sam'],
      place: 'Kinton',
      tags: ['food'],
    })
    expect(result.status).toBe('added')
    if (result.status !== 'added') return
    expect(result.failedPhotos).toEqual([])
    expect(result.moment).toMatchObject({
      title: 'Ramen with Sam',
      date: '2026-11-29',
      people: ['Sam'],
      place: 'Kinton',
      tags: ['food'],
    })
    expect(result.moment.moods).toEqual([
      { name: 'happy', valence: 4 },
      { name: 'wistful', valence: null },
    ])
  })

  it('gives every added moment a fresh id, apart from the ones it loaded', async () => {
    const source = createDemoSource()
    const first = await source.add(blankDraft(TODAY))
    const second = await source.add(blankDraft(TODAY))
    expect(first.status).toBe('added')
    expect(second.status).toBe('added')
    if (first.status !== 'added' || second.status !== 'added') return
    expect(new Set([first.moment.id, second.moment.id]).size).toBe(2)
    expect(
      [first.moment.id, second.moment.id].some((id) =>
        DEMO_MOMENTS.some((moment) => moment.id === id),
      ),
    ).toBe(false)
  })

  it('keeps the slip photos preview urls for the details sheet', async () => {
    const result = await createDemoSource().add({
      ...blankDraft(TODAY),
      title: 'Pictures',
      photos: [ready('p1')],
    })
    expect(result.status).toBe('added')
    if (result.status !== 'added') return
    expect(result.moment.photos.map((shown) => shown.url)).toEqual(['blob:p1'])
  })

  it('does not change the moments it started with', async () => {
    const source = createDemoSource({ moments: [] })
    await source.add(blankDraft(TODAY))
    expect(await source.load()).toEqual([])
  })
})

describe('suggestions', () => {
  const mood = (name: string, valence: Mood['valence'], momentCount: number): WithCount<Mood> => ({
    id: name,
    name,
    slug: name,
    emoji: null,
    valence,
    createdAt: '2026-01-01T00:00:00Z',
    momentCount,
  })

  it('offers every mood the api lists, even one no moment has yet, in its order', async () => {
    const { api } = fakeApi({ moods: [mood('happy', 4, 3), mood('wistful', -1, 0)] })
    const suggestions = await createApiSource({ api }).suggestions()
    expect(suggestions.moods).toEqual([
      { name: 'happy', valence: 4, emoji: null },
      { name: 'wistful', valence: -1, emoji: null },
    ])
  })

  it('offers the demo life its own moods', async () => {
    const suggestions = await createDemoSource().suggestions()
    expect(suggestions.moods.length).toBeGreaterThan(0)
  })
})

describe('momentToShopMoment', () => {
  it('carries a moment over with names only, and photos by their url', () => {
    const moment = viewMoment({
      id: 'm9',
      title: 'Ramen with Sam',
      occurredOn: '2026-11-01',
      note: 'Slurp.',
      highlight: true,
      place: {
        id: 'pl1',
        name: 'Kinton',
        slug: 'kinton',
        description: '',
        emoji: null,
        lat: null,
        lng: null,
        createdAt: '2026-01-01T00:00:00Z',
      },
      people: [
        {
          id: 'p1',
          name: 'Sam',
          slug: 'sam',
          description: '',
          emoji: null,
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
      moods: [
        {
          id: 'mo1',
          name: 'happy',
          slug: 'happy',
          emoji: null,
          valence: 4,
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
      tags: [{ name: 'food', emoji: null }],
      photos: [{ id: 'att1', caption: 'the bowl', contentType: 'image/jpeg' }],
    })
    expect(momentToShopMoment(moment)).toEqual({
      id: 'm9',
      title: 'Ramen with Sam',
      date: '2026-11-01',
      note: 'Slurp.',
      highlight: true,
      place: 'Kinton',
      people: ['Sam'],
      moods: [{ name: 'happy', valence: 4 }],
      tags: ['food'],
      photos: [{ caption: 'the bowl', url: '/api/attachments/att1' }],
    })
  })

  it('leaves the place out when there is none, and the valence when the mood has none', () => {
    const moment = viewMoment({
      moods: [
        {
          id: 'mo2',
          name: 'wistful',
          slug: 'wistful',
          emoji: null,
          valence: null,
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
    })
    const shopMoment = momentToShopMoment(moment)
    expect(shopMoment.place).toBeNull()
    expect(shopMoment.moods).toEqual([{ name: 'wistful', valence: null }])
  })
})

describe('createApiSource', () => {
  it('walks the pages until together they hold every moment, oldest first', async () => {
    const all = Array.from({ length: 190 }, (_, index) => viewMoment({ id: `m${index}` }))
    const { api, finds } = fakeApi({
      pages: [
        { items: all.slice(0, 100), total: 190, offset: 0 },
        { items: all.slice(100), total: 190, offset: 100 },
      ],
    })

    const moments = await createApiSource({ api }).load()

    expect(finds).toEqual([
      { limit: 100, offset: 0, order: 'oldest' },
      { limit: 100, offset: 100, order: 'oldest' },
    ])
    expect(moments).toHaveLength(190)
    expect(moments.map((moment) => moment.id)).toEqual(all.map((moment) => moment.id))
  })

  it('asks once when every moment fits on one page', async () => {
    const three = [viewMoment({ id: 'm1' }), viewMoment({ id: 'm2' }), viewMoment({ id: 'm3' })]
    const { api, finds } = fakeApi({ pages: [{ items: three, total: 3, offset: 0 }] })

    const moments = await createApiSource({ api }).load()

    expect(finds).toEqual([{ limit: 100, offset: 0, order: 'oldest' }])
    expect(moments).toHaveLength(3)
  })

  it('stops at an empty page, whatever the count said', async () => {
    const { api, finds } = fakeApi({
      pages: [{ items: [], total: 190, offset: 0 }],
    })
    const moments = await createApiSource({ api }).load()
    expect(finds).toHaveLength(1)
    expect(moments).toEqual([])
  })

  it('adds by creating the moment, uploading its photos in order, then fetching it back', async () => {
    const saved = viewMoment({
      id: 'moment-1',
      title: 'Ramen',
      photos: [{ id: 'att1', caption: '', contentType: 'image/jpeg' }],
    })
    const { api, calls, created } = fakeApi({ momentsById: { 'moment-1': saved } })
    const draft = {
      ...blankDraft(TODAY),
      title: 'Ramen',
      photos: [ready('a'), ready('b')],
    }

    const result = await createApiSource({ api }).add(draft)

    expect(result).toEqual({
      status: 'added',
      moment: momentToShopMoment(saved),
      failedPhotos: [],
    })
    expect(created).toEqual([{ title: 'Ramen', date: '2026-11-29' }])
    expect(calls).toEqual([
      'create Ramen',
      'upload moment-1 a.jpg',
      'upload moment-1 b.jpg',
      'fetch moment-1',
    ])
  })

  it('is still added when a photo fails, passing the failure along', async () => {
    const saved = viewMoment({ id: 'moment-1', title: 'Ramen' })
    const { api } = fakeApi({ failUploads: { 'b.jpg': 1 }, momentsById: { 'moment-1': saved } })

    const result = await createApiSource({ api }).add({
      ...blankDraft(TODAY),
      title: 'Ramen',
      photos: [ready('a'), ready('b')],
    })

    expect(result.status).toBe('added')
    if (result.status !== 'added') return
    expect(result.failedPhotos).toEqual([{ id: 'b', filename: 'b.jpg', message: 'Upload broke.' }])
    expect(result.moment.id).toBe('moment-1')
  })

  it('fails without uploading anything when the create call fails', async () => {
    const { api, calls } = fakeApi({ failCreate: 1 })

    const result = await createApiSource({ api }).add({
      ...blankDraft(TODAY),
      title: 'Ramen',
      photos: [ready('a')],
    })

    expect(result).toEqual({ status: 'failed', message: 'The server is asleep.' })
    expect(calls).toEqual(['create Ramen'])
  })

  it('says the mochi was saved when fetching it back fails', async () => {
    const { api } = fakeApi()
    const result = await createApiSource({ api }).add({ ...blankDraft(TODAY), title: 'Ramen' })
    expect(result).toEqual({
      status: 'failed',
      message: 'It was saved, but the shop could not show it: Gone.',
    })
  })
})
