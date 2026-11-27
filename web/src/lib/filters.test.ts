import { describe, expect, it } from 'vitest'
import { activeFilters, filtersFromUrl, toggleFilterPath } from './filters.ts'

const url = (path: string) => new URL(path, 'https://mochi.test')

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
})
