import { describe, expect, it } from 'vitest'
import type { Tag } from '../model.ts'
import { parseTagsFile, renderTagsFile } from './tags-file.ts'

const TAGS: Tag[] = [
  {
    id: 't_aaaaaaaa',
    kind: 'person',
    name: 'Zoë Müller',
    slug: 'zoe-muller',
    description: 'friend: from the "gym" #1\nsecond line',
    emoji: '🧗',
    lat: null,
    lng: null,
    createdAt: '2026-11-28T02:14:09.000Z',
  },
  {
    id: 't_bbbbbbbb',
    kind: 'place',
    name: '東京',
    slug: '東京',
    description: '',
    emoji: null,
    lat: 35.6762,
    lng: -0.0000001,
    createdAt: '2026-11-28T02:14:10.000Z',
  },
  {
    id: 't_cccccccc',
    kind: 'theme',
    name: 'true',
    slug: 'true',
    description: ' ',
    emoji: null,
    lat: null,
    lng: null,
    createdAt: '2026-11-28T02:14:11.000Z',
  },
]

describe('tags.yaml', () => {
  it('reads back every field of every tag', () => {
    expect(parseTagsFile(renderTagsFile(TAGS))).toEqual(TAGS)
  })

  it('writes and reads an empty list', () => {
    expect(renderTagsFile([])).toBe('tags: []\n')
    expect(parseTagsFile('tags: []\n')).toEqual([])
  })

  it('explains a tag with a missing field or unknown kind', () => {
    expect(() => parseTagsFile('tags:\n  - id: t_1\n')).toThrow(/tags\.0/)
    expect(() => parseTagsFile(renderTagsFile(TAGS).replace('kind: place', 'kind: pet'))).toThrow(
      /kind/,
    )
  })
})
