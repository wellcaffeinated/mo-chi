import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestServices, resetDatabase, TEST_AUTHOR } from '../../test/services.ts'

let services: ReturnType<typeof createTestServices>

beforeEach(async () => {
  await resetDatabase()
  services = createTestServices()
})

const climbing = {
  title: 'Met Maya at the climbing gym',
  date: '2019-03-14',
  people: ['Maya', 'Jasper'],
  place: 'Joe Rockheads',
  moods: ['excited'],
  tags: ['Climbing'],
}

const names = (items: { name: string }[]) => items.map((item) => item.name)

describe('add', () => {
  it('stores the moment with its names and reports the ones it created', async () => {
    const { moment, created } = await services.moments.add(climbing, TEST_AUTHOR)
    expect(moment).toMatchObject({
      title: 'Met Maya at the climbing gym',
      occurredOn: '2019-03-14',
      author: 'sarah@example.com',
      source: 'mcp',
      highlight: false,
      photos: [],
    })
    expect(moment.id).toMatch(/^m_[a-z2-7]{8}$/)
    expect(names(moment.people)).toEqual(['Jasper', 'Maya'])
    expect(moment.place?.name).toBe('Joe Rockheads')
    expect(moment.place?.id).toMatch(/^l_/)
    expect(names(moment.moods)).toEqual(['excited'])
    expect(moment.tags).toEqual([{ name: 'climbing', emoji: null }])
    expect(created).toEqual({
      people: ['Maya', 'Jasper'],
      places: ['Joe Rockheads'],
      moods: ['excited'],
      tags: ['climbing'],
    })
  })

  it('reuses existing names across spellings and keeps the first spelling', async () => {
    await services.moments.add(climbing, TEST_AUTHOR)
    const { moment, created } = await services.moments.add(
      {
        title: 'Bouldering again',
        date: '2019-04',
        people: ['maya', 'MAYA'],
        place: 'joe rockheads',
        tags: [' CLIMBING '],
      },
      TEST_AUTHOR,
    )
    expect(created).toEqual({ people: [], places: [], moods: [], tags: [] })
    expect(names(moment.people)).toEqual(['Maya'])
    expect(moment.place?.name).toBe('Joe Rockheads')
    expect(names(moment.tags)).toEqual(['climbing'])
  })

  it('rejects bad input with a message saying how to fix it', async () => {
    const add = (input: Partial<typeof climbing>) =>
      services.moments.add({ ...climbing, ...input }, TEST_AUTHOR)
    await expect(add({ date: 'March 2019' })).rejects.toThrow(/YYYY-MM-DD/)
    await expect(add({ title: '   ' })).rejects.toThrow(/needs a title/)
    await expect(add({ title: 'x'.repeat(201) })).rejects.toThrow(/under 200/)
    await expect(add({ tags: ['!!'] })).rejects.toThrow(/letter or digit/)
  })

  it('writes nothing when one part of the write fails', async () => {
    await expect(
      services.moments.add({ ...climbing, people: ['Maya', ''] }, TEST_AUTHOR),
    ).rejects.toThrow()
    expect(await services.people.list()).toEqual([])
    expect(await services.places.list()).toEqual([])
    expect((await services.moments.find({})).total).toBe(0)
  })
})

describe('update', () => {
  it('changes fields, replaces a list and adds or removes single names', async () => {
    const { moment } = await services.moments.add(climbing, TEST_AUTHOR)
    const { moment: updated, created } = await services.moments.update(moment.id, {
      title: 'Met Maya',
      people: ['Maya'],
      add: { tags: ['friendship'], moods: ['nervous'] },
      remove: { tags: ['climbing'] },
    })
    expect(updated.title).toBe('Met Maya')
    expect(names(updated.people)).toEqual(['Maya'])
    expect(names(updated.moods)).toEqual(['excited', 'nervous'])
    expect(names(updated.tags)).toEqual(['friendship'])
    expect(updated.place?.name).toBe('Joe Rockheads')
    expect(created).toEqual({ people: [], places: [], moods: ['nervous'], tags: ['friendship'] })
    expect(updated.updatedAt > moment.updatedAt).toBe(true)
  })

  it('moves the moment to a new place, then clears it with null', async () => {
    const { moment } = await services.moments.add(climbing, TEST_AUTHOR)
    const moved = await services.moments.update(moment.id, { place: 'Cottage' })
    expect(moved.moment.place?.name).toBe('Cottage')
    expect(moved.created.places).toEqual(['Cottage'])
    const cleared = await services.moments.update(moment.id, { place: null })
    expect(cleared.moment.place).toBeNull()
  })

  it('reports an unknown id', async () => {
    await expect(services.moments.update('m_nothere', { title: 'x' })).rejects.toThrow(
      /find_moments/,
    )
  })
})

describe('remove', () => {
  it('deletes the moment and its photos, files and all', async () => {
    const { moment } = await services.moments.add(climbing, TEST_AUTHOR)
    const photo = await services.attachments.addImage({
      momentId: moment.id,
      filename: 'wall.png',
      contentType: 'image/png',
      sizeBytes: 4,
      body: new Uint8Array([1, 2, 3, 4]),
    })

    await services.moments.remove(moment.id)

    await expect(services.moments.get(moment.id)).rejects.toThrow()
    expect(await env.PHOTOS.head(photo.r2Key)).toBeNull()
  })
})

describe('find', () => {
  beforeEach(async () => {
    const add = (input: { title: string; date: string; people?: string[]; note?: string }) =>
      services.moments.add(input, TEST_AUTHOR)
    await add({ title: 'Year only', date: '2019', people: ['Maya'] })
    await add({ title: 'March', date: '2019-03', people: ['Maya', 'Sam'] })
    await add({
      title: 'Mid March',
      date: '2019-03-14',
      people: ['Sam'],
      note: 'Tea at 100% strength',
    })
    await add({ title: 'Next year', date: '2020-01-02' })
  })

  const titles = (page: { items: { title: string }[] }) => page.items.map((item) => item.title)

  it('lists newest first with imprecise dates at the start of their period', async () => {
    expect(titles(await services.moments.find({}))).toEqual([
      'Next year',
      'Mid March',
      'March',
      'Year only',
    ])
  })

  it('requires every named tag', async () => {
    expect(titles(await services.moments.find({ people: ['maya', 'Sam'] }))).toEqual(['March'])
  })

  it('treats "to" as inclusive at its own precision', async () => {
    expect(titles(await services.moments.find({ to: '2019' }))).toHaveLength(3)
    expect(titles(await services.moments.find({ from: '2019-03', to: '2019-03' }))).toEqual([
      'Mid March',
      'March',
    ])
  })

  it('matches text literally, including LIKE wildcards', async () => {
    expect(titles(await services.moments.find({ text: '100%' }))).toEqual(['Mid March'])
    expect(titles(await services.moments.find({ text: '_' }))).toEqual([])
  })

  it('pages with a total', async () => {
    const page = await services.moments.find({ limit: 2, offset: 1 })
    expect(page).toMatchObject({ total: 4, offset: 1 })
    expect(titles(page)).toEqual(['Mid March', 'March'])
  })

  it('counts moments per year under the same filter', async () => {
    expect(await services.moments.yearCounts({})).toEqual([
      { year: '2020', count: 1 },
      { year: '2019', count: 3 },
    ])
    expect(await services.moments.yearCounts({ people: ['Sam'] })).toEqual([
      { year: '2019', count: 2 },
    ])
  })

  it('filters by place, mood and tag', async () => {
    await services.moments.add(
      { title: 'Gym day', date: '2021', place: 'Gym', moods: ['tired'], tags: ['climbing'] },
      TEST_AUTHOR,
    )
    expect(titles(await services.moments.find({ place: 'gym' }))).toEqual(['Gym day'])
    expect(titles(await services.moments.find({ moods: ['Tired'] }))).toEqual(['Gym day'])
    expect(titles(await services.moments.find({ tags: ['Climbing'] }))).toEqual(['Gym day'])
  })

  it('reports an unknown tag name', async () => {
    await expect(services.moments.find({ people: ['Nobody'] })).rejects.toThrow(/list_names/)
  })
})
