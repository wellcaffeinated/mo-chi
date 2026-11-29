import { describe, expect, it } from 'vitest'
import { editPath, kindFromPath, listPath, storyPathFor } from './name-kinds.ts'

describe('kindFromPath', () => {
  it('maps the four URL words to their kinds', () => {
    expect(kindFromPath('people')?.kind).toBe('person')
    expect(kindFromPath('places')?.kind).toBe('place')
    expect(kindFromPath('tags')?.kind).toBe('tag')
    expect(kindFromPath('moods')?.kind).toBe('mood')
  })
  it('is null for anything else, including object keys', () => {
    expect(kindFromPath('cats')).toBeNull()
    expect(kindFromPath('toString')).toBeNull()
    expect(kindFromPath(undefined)).toBeNull()
  })
  it('says which fields each kind has', () => {
    expect(kindFromPath('places')).toMatchObject({ hasDescription: true, hasCoordinates: true })
    expect(kindFromPath('moods')).toMatchObject({ hasValence: true, hasDescription: false })
    expect(kindFromPath('tags')).toMatchObject({ hasValence: false, hasCoordinates: false })
  })
})

describe('paths', () => {
  const tags = kindFromPath('tags')
  it('builds list, edit and story paths, encoding the key', () => {
    if (!tags) throw new Error('tags is a kind')
    expect(listPath(tags)).toBe('/names/tags')
    expect(editPath(tags, 'rock climbing')).toBe('/names/tags/rock%20climbing')
    expect(storyPathFor(tags, 'a/b')).toBe('/stories/tag/a%2Fb')
  })
})
