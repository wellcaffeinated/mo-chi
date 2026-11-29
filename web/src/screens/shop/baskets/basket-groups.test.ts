import { describe, expect, it } from 'vitest'
import type { ShopMoment } from '../shop-moment.ts'
import {
  basketKeyOf,
  basketsOf,
  NONE_BASKET_KEY,
  oldestFirst,
  scrollTopToReveal,
} from './basket-groups.ts'

function moment(id: string, over: Partial<ShopMoment> = {}): ShopMoment {
  return {
    id,
    title: `Title ${id}`,
    date: '2026-01-01',
    moods: [],
    note: '',
    photos: [],
    highlight: false,
    people: [],
    place: null,
    tags: [],
    ...over,
  }
}

describe('basketsOf', () => {
  const moments = [
    moment('a', { tags: ['walk'], date: '2026-03-01' }),
    moment('b', { tags: ['walk', 'food'], date: '2026-01-01' }),
    moment('c', { date: '2026-02-01' }),
  ]

  it('makes a basket per group, biggest first and the none group last', () => {
    const baskets = basketsOf(moments, 'tags')
    expect(baskets.map((basket) => basket.key)).toEqual(['walk', 'food', NONE_BASKET_KEY])
    expect(baskets.map((basket) => basket.label)).toEqual(['#walk', '#food', 'no tag'])
  })

  it('heaps each basket oldest first', () => {
    const [walk] = basketsOf(moments, 'tags')
    expect(walk?.mochi.map((mochi) => mochi.id)).toEqual(['b', 'a'])
  })

  it('labels the arriving mochi as new, and only it', () => {
    const labels = basketsOf(moments, 'tags', { arrivingId: 'a' }).flatMap((basket) =>
      basket.mochi.map((mochi) => mochi.label),
    )
    expect(labels).toEqual([
      'a mochi: Title b',
      'a new mochi: Title a',
      'a mochi: Title b',
      'a mochi: Title c',
    ])
  })

  it('has no baskets without moments', () => {
    expect(basketsOf([], 'people')).toEqual([])
  })
})

describe('oldestFirst', () => {
  it('sorts partial dates before the full dates in them', () => {
    const sorted = oldestFirst([
      moment('x', { date: '2019-03-02' }),
      moment('y', { date: '2019-03' }),
      moment('z', { date: '2018' }),
    ])
    expect(sorted.map((item) => item.id)).toEqual(['z', 'y', 'x'])
  })

  it('leaves its input alone', () => {
    const input = [moment('x', { date: '2020' }), moment('y', { date: '2019' })]
    oldestFirst(input)
    expect(input.map((item) => item.id)).toEqual(['x', 'y'])
  })
})

describe('basketKeyOf', () => {
  const baskets = basketsOf(
    [moment('a', { tags: ['walk', 'food'] }), moment('b', { tags: ['food'] }), moment('c')],
    'tags',
  )

  it('finds the first basket the moment is in', () => {
    expect(basketKeyOf(baskets, 'a')).toBe('food')
  })

  it('finds the none basket', () => {
    expect(basketKeyOf(baskets, 'c')).toBe(NONE_BASKET_KEY)
  })

  it('is null for a moment that is on no basket', () => {
    expect(basketKeyOf(baskets, 'nope')).toBeNull()
  })
})

describe('scrollTopToReveal', () => {
  const view = { viewHeight: 600, height: 30, margin: 100 }

  it('stays put when the mochi is comfortably in view', () => {
    expect(scrollTopToReveal({ ...view, scrollTop: 200, top: 400 })).toBe(200)
  })

  it('puts the mochi in the middle when it is below the view', () => {
    expect(scrollTopToReveal({ ...view, scrollTop: 0, top: 1000 })).toBe(715)
  })

  it('puts the mochi in the middle when it is too close to an edge', () => {
    expect(scrollTopToReveal({ ...view, scrollTop: 200, top: 250 })).toBe(0)
  })

  it('never scrolls above the top', () => {
    expect(scrollTopToReveal({ ...view, scrollTop: 300, top: 20 })).toBe(0)
  })
})
