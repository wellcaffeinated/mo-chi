import { describe, expect, it } from 'vitest'
import {
  activeFilters,
  clearFiltersPath,
  filtersFromUrl,
  toggleFilterPath,
  toggleMoodPath,
} from './filters.ts'

const url = (path: string) => new URL(path, 'https://mo-chi.test')

describe('filters', () => {
  it('reads repeated tag filters and a valid mood from the URL', () => {
    const input = filtersFromUrl(url('/?people=Maya&people=Sam&themes=climbing&mood=9'))
    expect(input).toEqual({
      people: ['Maya', 'Sam'],
      places: undefined,
      themes: ['climbing'],
      mood: undefined,
    })
    expect(activeFilters(input)).toEqual([
      { kind: 'person', name: 'Maya' },
      { kind: 'person', name: 'Sam' },
      { kind: 'theme', name: 'climbing' },
    ])
  })

  it('toggles one filter in the path', () => {
    expect(toggleFilterPath(url('/'), { kind: 'person', name: 'Zoë' })).toBe('/?people=Zo%C3%AB')
    expect(
      toggleFilterPath(url('/?people=Maya&people=Sam'), { kind: 'person', name: 'Maya' }),
    ).toBe('/?people=Sam')
    expect(toggleFilterPath(url('/?themes=a'), { kind: 'theme', name: 'a' })).toBe('/')
  })

  it('can keep the path, e.g. on the filter sheet', () => {
    expect(
      toggleFilterPath(
        url('/filters?mood=3'),
        { kind: 'place', name: 'Kyoto' },
        { path: '/filters' },
      ),
    ).toBe('/filters?mood=3&places=Kyoto')
    expect(
      toggleFilterPath(
        url('/filters?themes=a'),
        { kind: 'theme', name: 'a' },
        { path: '/filters' },
      ),
    ).toBe('/filters')
  })

  it('sets, switches and clears the mood filter', () => {
    expect(toggleMoodPath(url('/?people=Sam'), 4)).toBe('/?people=Sam&mood=4')
    expect(toggleMoodPath(url('/?mood=4'), 2)).toBe('/?mood=2')
    expect(toggleMoodPath(url('/filters?mood=4'), 4, { path: '/filters' })).toBe('/filters')
    expect(clearFiltersPath()).toBe('/')
  })
})
