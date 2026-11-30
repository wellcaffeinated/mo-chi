import { describe, expect, it } from 'vitest'
import { readShopUrl, SHOP_DEFAULTS, shopHref } from './shop-url.ts'

const at = (path: string) => new URL(path, 'https://mo-chi.test')

describe('readShopUrl', () => {
  it('gives the defaults for the plain shop', () => {
    expect(readShopUrl(at('/'))).toEqual(SHOP_DEFAULTS)
  })

  it('reads the view and both groupings', () => {
    expect(readShopUrl(at('/?view=baskets&shelves=tags&baskets=people'))).toEqual({
      view: 'baskets',
      shelves: 'tags',
      baskets: 'people',
    })
  })

  it('falls back to the default for anything unknown', () => {
    // The journey's shelves are never by mood, and the baskets have no "all".
    expect(readShopUrl(at('/?view=garden&shelves=moods&baskets=all'))).toEqual(SHOP_DEFAULTS)
  })
})

describe('shopHref', () => {
  it('writes only what differs from the defaults', () => {
    expect(shopHref(at('/'), { view: 'baskets' })).toBe('/?view=baskets')
    expect(shopHref(at('/?view=baskets'), { view: 'journey' })).toBe('/')
  })

  it('keeps the rest of the state, other parameters and the hash', () => {
    expect(shopHref(at('/?shelves=people&debug=1#top'), { baskets: 'tags' })).toBe(
      '/?shelves=people&debug=1&baskets=tags#top',
    )
  })
})
