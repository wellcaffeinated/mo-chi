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
  places: ['Joe Rockheads'],
  themes: ['climbing'],
}

describe('add', () => {
  it('stores the moment with its tags and reports the tags it created', async () => {
    const { moment, createdTags } = await services.moments.add(climbing, TEST_AUTHOR)
    expect(moment).toMatchObject({
      title: 'Met Maya at the climbing gym',
      occurredOn: '2019-03-14',
      author: 'sarah@example.com',
      source: 'mcp',
      highlight: false,
      mood: null,
      photos: [],
    })
    expect(moment.id).toMatch(/^m_[a-z2-7]{8}$/)
    expect(moment.people.map((tag) => tag.name)).toEqual(['Jasper', 'Maya'])
    expect(moment.places.map((tag) => tag.name)).toEqual(['Joe Rockheads'])
    expect(createdTags).toHaveLength(4)
  })

  it('reuses existing tags across spellings and keeps the first spelling', async () => {
    await services.moments.add(climbing, TEST_AUTHOR)
    const { moment, createdTags } = await services.moments.add(
      { title: 'Bouldering again', date: '2019-04', people: ['maya'], themes: ['Climbing'] },
      TEST_AUTHOR,
    )
    expect(createdTags).toEqual([])
    expect(moment.people.map((tag) => tag.name)).toEqual(['Maya'])
  })

  it('rejects bad input with a message saying how to fix it', async () => {
    const add = (input: Partial<typeof climbing> & { mood?: number; endsOn?: string }) =>
      services.moments.add({ ...climbing, ...input }, TEST_AUTHOR)
    await expect(add({ date: 'March 2019' })).rejects.toThrow(/YYYY-MM-DD/)
    await expect(add({ title: '   ' })).rejects.toThrow(/needs a title/)
    await expect(add({ title: 'x'.repeat(201) })).rejects.toThrow(/under 200/)
    await expect(add({ mood: 6 })).rejects.toThrow(/1 \(rough\) to 5/)
    await expect(add({ endsOn: '2019-02' })).rejects.toThrow(/before the date/)
  })

  it('writes nothing when one part of the write fails', async () => {
    await expect(
      services.moments.add({ ...climbing, people: ['Maya', ''] }, TEST_AUTHOR),
    ).rejects.toThrow()
    expect(await services.tags.list()).toEqual([])
  })
})

describe('update', () => {
  it('changes fields, replaces a tag kind and adds or removes single tags', async () => {
    const { moment } = await services.moments.add(climbing, TEST_AUTHOR)
    const { moment: updated, createdTags } = await services.moments.update(moment.id, {
      title: 'Met Maya',
      mood: 4,
      people: ['Maya'],
      addTags: [{ kind: 'theme', name: 'friendship' }],
      removeTags: [{ kind: 'theme', name: 'climbing' }],
    })
    expect(updated.title).toBe('Met Maya')
    expect(updated.mood).toBe(4)
    expect(updated.people.map((tag) => tag.name)).toEqual(['Maya'])
    expect(updated.themes.map((tag) => tag.name)).toEqual(['friendship'])
    expect(updated.places.map((tag) => tag.name)).toEqual(['Joe Rockheads'])
    expect(createdTags).toEqual([{ kind: 'theme', name: 'friendship' }])
    expect(updated.updatedAt > moment.updatedAt).toBe(true)
  })

  it('clears mood and ends_on with null', async () => {
    const { moment } = await services.moments.add(
      { ...climbing, mood: 3, endsOn: '2019-03-20' },
      TEST_AUTHOR,
    )
    const { moment: updated } = await services.moments.update(moment.id, {
      mood: null,
      endsOn: null,
    })
    expect(updated).toMatchObject({ mood: null, endsOn: null })
  })

  it('reports an unknown id', async () => {
    await expect(services.moments.update('m_nothere', { title: 'x' })).rejects.toThrow(
      /find_moments/,
    )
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

  it('reports an unknown tag name', async () => {
    await expect(services.moments.find({ people: ['Nobody'] })).rejects.toThrow(/list_tags/)
  })
})
