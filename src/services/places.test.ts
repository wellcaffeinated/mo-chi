import { beforeEach, describe, expect, it } from 'vitest'
import { createTestServices, resetDatabase, TEST_AUTHOR } from '../../test/services.ts'

let services: ReturnType<typeof createTestServices>

beforeEach(async () => {
  await resetDatabase()
  services = createTestServices()
  await services.moments.add({ title: 'Climbing', date: '2019', place: 'Gym' }, TEST_AUTHOR)
  await services.moments.add({ title: 'Swim', date: '2020', place: 'Cottage' }, TEST_AUTHOR)
})

describe('update', () => {
  it('adds coordinates and clears them again', async () => {
    const placed = await services.places.update({ name: 'gym', lat: 43.7, lng: -79.34 })
    expect(placed.item).toMatchObject({ name: 'Gym', lat: 43.7, lng: -79.34 })
    const cleared = await services.places.update({ name: 'gym', lat: null, lng: null })
    expect(cleared.item).toMatchObject({ lat: null, lng: null })
  })

  it('needs lat and lng together and in range', async () => {
    await expect(services.places.update({ name: 'Gym', lat: 43.7 })).rejects.toThrow(/together/)
    await expect(services.places.update({ name: 'Gym', lat: 91, lng: 0 })).rejects.toThrow(/lat 91/)
    await expect(services.places.update({ name: 'Gym', lat: 0, lng: 181 })).rejects.toThrow(
      /lng 181/,
    )
  })

  it('merges by moving every moment to the other place', async () => {
    await services.places.update({ name: 'Cottage', mergeInto: 'Gym' })
    const places = await services.places.list()
    expect(places.map((place) => [place.name, place.momentCount])).toEqual([['Gym', 2]])
  })
})
