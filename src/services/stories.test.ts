import { beforeEach, describe, expect, it } from 'vitest'
import { createTestServices, resetDatabase, TEST_AUTHOR } from '../../test/services.ts'

let services: ReturnType<typeof createTestServices>

beforeEach(async () => {
  await resetDatabase()
  services = createTestServices()
  const add = (title: string, date: string, people: string[], places: string[] = []) =>
    services.moments.add({ title, date, people, places }, TEST_AUTHOR)
  await add('Second', '2020-05-01', ['Maya', 'Sam'], ['Gym'])
  await add('First', '2019', ['Maya', 'Sam', 'Lee'], ['Gym'])
  await add('Third', '2021-01', ['Maya', 'Lee'], ['Cottage'])
  await add('Unrelated', '2022', ['Sam'])
})

describe('story', () => {
  it('tells one tag over time, oldest first, with who and where', async () => {
    const story = await services.stories.story('maya')
    expect(story.tag.name).toBe('Maya')
    expect(story.count).toBe(3)
    expect(story.moments.map((moment) => moment.title)).toEqual(['First', 'Second', 'Third'])
    expect(story.first?.title).toBe('First')
    expect(story.latest?.title).toBe('Third')
    expect(story.oftenWith.map(({ tag, count }) => [tag.name, count])).toEqual([
      ['Lee', 2],
      ['Sam', 2],
    ])
    expect(story.places.map(({ tag, count }) => [tag.name, count])).toEqual([
      ['Gym', 2],
      ['Cottage', 1],
    ])
  })
})
