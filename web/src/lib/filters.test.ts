import { describe, expect, it } from 'vitest'
import { activeFilters, clearFiltersPath, filtersFromUrl, toggleFilterPath } from './filters.ts'

const url = (path: string) => new URL(path, 'https://mo-chi.test')

describe('filters', () => {
  it('reads repeated filters and one place from the URL', () => {
    const input = filtersFromUrl(
      url('/?people=Maya&people=Sam&tags=climbing&moods=happy&place=Gym'),
    )
    expect(input).toEqual({
      people: ['Maya', 'Sam'],
      place: 'Gym',
      moods: ['happy'],
      tags: ['climbing'],
    })
    expect(activeFilters(input)).toEqual([
      { kind: 'person', name: 'Maya' },
      { kind: 'person', name: 'Sam' },
      { kind: 'place', name: 'Gym' },
      { kind: 'mood', name: 'happy' },
      { kind: 'tag', name: 'climbing' },
    ])
  })

  it('toggles one filter in the path', () => {
    expect(toggleFilterPath(url('/'), { kind: 'person', name: 'Zoë' })).toBe('/?people=Zo%C3%AB')
    expect(
      toggleFilterPath(url('/?people=Maya&people=Sam'), { kind: 'person', name: 'Maya' }),
    ).toBe('/?people=Sam')
    expect(toggleFilterPath(url('/?tags=a'), { kind: 'tag', name: 'a' })).toBe('/')
    expect(toggleFilterPath(url('/'), { kind: 'mood', name: 'sad' })).toBe('/?moods=sad')
  })

  it('keeps one place: a new one replaces it, the same one clears it', () => {
    expect(toggleFilterPath(url('/?place=Gym'), { kind: 'place', name: 'Kyoto' })).toBe(
      '/?place=Kyoto',
    )
    expect(toggleFilterPath(url('/?place=Gym'), { kind: 'place', name: 'Gym' })).toBe('/')
  })

  it('can keep the path, e.g. on the filter sheet', () => {
    expect(
      toggleFilterPath(
        url('/filters?moods=calm'),
        { kind: 'place', name: 'Kyoto' },
        { path: '/filters' },
      ),
    ).toBe('/filters?moods=calm&place=Kyoto')
    expect(clearFiltersPath()).toBe('/')
  })
})
