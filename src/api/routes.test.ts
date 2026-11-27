import { exports } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestServices, resetDatabase } from '../../test/services.ts'

const ORIGIN = 'https://example.test'

function call(method: string, path: string, body?: unknown) {
  return exports.default.fetch(`${ORIGIN}${path}`, {
    method,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function createMoment(body: Record<string, unknown>) {
  const response = await call('POST', '/api/moments', { date: '2024-05-01', ...body })
  expect(response.status).toBe(201)
  return (await response.json()) as {
    moment: { id: string; title: string }
    createdTags: unknown[]
  }
}

beforeEach(resetDatabase)

describe('moments api', () => {
  it('creates a moment authored by the identity with source web', async () => {
    const response = await call('POST', '/api/moments', {
      title: 'Picnic',
      date: '2024-05-01',
      people: ['Maya'],
      places: [{ name: 'High Park', lat: 43.64, lng: -79.46 }],
    })
    expect(response.status).toBe(201)
    const body = (await response.json()) as {
      moment: { title: string; author: string; source: string; people: { name: string }[] }
      createdTags: unknown[]
    }
    expect(body.moment).toMatchObject({
      title: 'Picnic',
      author: 'test@example.com',
      source: 'web',
    })
    expect(body.moment.people.map((tag) => tag.name)).toEqual(['Maya'])
    expect(body.createdTags).toHaveLength(2)
  })

  it('answers 400 for a body that is not valid', async () => {
    const response = await call('POST', '/api/moments', { date: '2024-05-01' })
    expect(response.status).toBe(400)
    expect(((await response.json()) as { error: string }).error).toMatch(/title/)
  })

  it('answers 400 for a body that is not JSON', async () => {
    const response = await exports.default.fetch(`${ORIGIN}/api/moments`, {
      method: 'POST',
      body: 'nope',
    })
    expect(response.status).toBe(400)
  })

  it('leaves semantic checks to the service', async () => {
    const response = await call('POST', '/api/moments', { title: 'x', date: 'last week' })
    expect(response.status).toBe(400)
  })

  it('gets one moment', async () => {
    const { moment } = await createMoment({ title: 'Picnic' })
    const response = await call('GET', `/api/moments/${moment.id}`)
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ id: moment.id, title: 'Picnic' })
  })

  it('answers 404 for a missing moment', async () => {
    expect((await call('GET', '/api/moments/m_missing')).status).toBe(404)
    expect((await call('PATCH', '/api/moments/m_missing', { title: 'x' })).status).toBe(404)
    expect((await call('DELETE', '/api/moments/m_missing')).status).toBe(404)
  })

  it('lists with filters and paging', async () => {
    await createMoment({ title: 'Picnic', date: '2024-05-01', people: ['Maya', 'Sam'] })
    await createMoment({ title: 'Hike', date: '2023-06-01', people: ['Maya'], highlight: true })
    await createMoment({ title: 'Dinner', date: '2022-01-01', people: ['Sam'] })

    const both = await (await call('GET', '/api/moments?people=Maya&people=Sam')).json()
    expect(both).toMatchObject({ total: 1, offset: 0 })

    const oldest = (await (await call('GET', '/api/moments?order=oldest&limit=2')).json()) as {
      items: { title: string }[]
      total: number
    }
    expect(oldest.items.map((item) => item.title)).toEqual(['Dinner', 'Hike'])
    expect(oldest.total).toBe(3)

    const highlights = (await (await call('GET', '/api/moments?highlight=true')).json()) as {
      items: { title: string }[]
    }
    expect(highlights.items.map((item) => item.title)).toEqual(['Hike'])

    const text = (await (await call('GET', '/api/moments?text=Dinner')).json()) as { total: number }
    expect(text.total).toBe(1)
  })

  it('answers 400 for a bad query and 404 for an unknown tag filter', async () => {
    expect((await call('GET', '/api/moments?limit=lots')).status).toBe(400)
    expect((await call('GET', '/api/moments?people=Nobody')).status).toBe(404)
  })

  it('updates a moment', async () => {
    const { moment } = await createMoment({ title: 'Picnic' })
    const response = await call('PATCH', `/api/moments/${moment.id}`, {
      title: 'Big picnic',
      mood: 5,
      themes: ['summer'],
    })
    expect(response.status).toBe(200)
    const body = (await response.json()) as {
      moment: { title: string; mood: number }
      createdTags: unknown[]
    }
    expect(body.moment).toMatchObject({ title: 'Big picnic', mood: 5 })
    expect(body.createdTags).toHaveLength(1)
  })

  it('answers 400 when an update has an unknown field', async () => {
    const { moment } = await createMoment({ title: 'Picnic' })
    expect((await call('PATCH', `/api/moments/${moment.id}`, { titel: 'x' })).status).toBe(400)
  })

  it('deletes a moment with 204', async () => {
    const { moment } = await createMoment({ title: 'Picnic' })
    const response = await call('DELETE', `/api/moments/${moment.id}`)
    expect(response.status).toBe(204)
    expect(await response.text()).toBe('')
    expect((await call('GET', `/api/moments/${moment.id}`)).status).toBe(404)
  })
})

describe('tags api', () => {
  beforeEach(async () => {
    await createMoment({ title: 'Picnic', people: ['Maya', 'Maya Jr'], places: ['High Park'] })
  })

  it('lists tags, optionally by kind', async () => {
    const all = (await (await call('GET', '/api/tags')).json()) as { name: string }[]
    expect(all).toHaveLength(3)
    const people = (await (await call('GET', '/api/tags?kind=person')).json()) as {
      name: string
      momentCount: number
    }[]
    expect(people.map((tag) => tag.name).sort()).toEqual(['Maya', 'Maya Jr'])
    expect(people[0]?.momentCount).toBe(1)
  })

  it('answers 400 for an unknown kind', async () => {
    expect((await call('GET', '/api/tags?kind=pet')).status).toBe(400)
    expect((await call('PATCH', '/api/tags/pet/maya', {})).status).toBe(400)
  })

  it('renames and describes a tag by slug', async () => {
    const response = await call('PATCH', '/api/tags/person/maya', {
      newName: 'Maya P',
      description: 'Sister',
      emoji: '🌸',
    })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      tag: { name: 'Maya P', description: 'Sister', emoji: '🌸' },
    })
  })

  it('sets coordinates on a place and rejects them on a person', async () => {
    const place = await call('PATCH', '/api/tags/place/high-park', { lat: 43.64, lng: -79.46 })
    expect(await place.json()).toMatchObject({ tag: { lat: 43.64, lng: -79.46 } })
    expect((await call('PATCH', '/api/tags/person/maya', { lat: 1 })).status).toBe(400)
  })

  it('merges a tag into another', async () => {
    const response = await call('PATCH', '/api/tags/person/maya-jr', { mergeInto: 'Maya' })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ tag: { name: 'Maya' }, mergedFrom: 'Maya Jr' })
  })

  it('answers 404 for a missing tag and 400 for a bad body', async () => {
    expect((await call('PATCH', '/api/tags/person/nobody', { description: 'x' })).status).toBe(404)
    expect((await call('PATCH', '/api/tags/person/maya', { emoji: 5 })).status).toBe(400)
  })
})

describe('stories api', () => {
  it('returns a story with the moments oldest first', async () => {
    const services = createTestServices()
    await services.moments.add(
      { title: 'Later', date: '2024-01-01', people: ['Maya'] },
      { email: 'test@example.com', source: 'web' },
    )
    await services.moments.add(
      { title: 'Earlier', date: '2020-01-01', people: ['Maya'] },
      { email: 'test@example.com', source: 'web' },
    )
    const response = await call('GET', '/api/stories/person/maya')
    expect(response.status).toBe(200)
    const story = (await response.json()) as {
      tag: { name: string }
      count: number
      moments: { title: string }[]
    }
    expect(story.tag.name).toBe('Maya')
    expect(story.count).toBe(2)
    expect(story.moments.map((moment) => moment.title)).toEqual(['Earlier', 'Later'])
  })

  it('answers 404 for a missing tag and 400 for a bad kind', async () => {
    expect((await call('GET', '/api/stories/person/nobody')).status).toBe(404)
    expect((await call('GET', '/api/stories/pet/maya')).status).toBe(400)
  })
})
