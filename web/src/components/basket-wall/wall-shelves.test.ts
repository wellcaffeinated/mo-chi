import { describe, expect, it } from 'vitest'
import { shelvesOf } from './wall-shelves.ts'

describe('shelvesOf', () => {
  it('puts the baskets in order, a few to a shelf, the last one short', () => {
    expect(shelvesOf(['a', 'b', 'c', 'd', 'e'], { perShelf: 2 })).toEqual([
      ['a', 'b'],
      ['c', 'd'],
      ['e'],
    ])
  })

  it('has no shelves without baskets', () => {
    expect(shelvesOf([], { perShelf: 2 })).toEqual([])
  })

  it('keeps at least one basket to a shelf', () => {
    expect(shelvesOf(['a', 'b'], { perShelf: 0 })).toEqual([['a'], ['b']])
  })
})
