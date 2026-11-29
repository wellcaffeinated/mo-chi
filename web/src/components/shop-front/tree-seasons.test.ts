import { describe, expect, it } from 'vitest'
import { seasonalTreeLook, treeNature } from './tree-seasons.ts'

const PLAIN = { blossoms: false, autumnColour: 'var(--leaf-autumn)' }
const look = (season: 'winter' | 'spring' | 'summer' | 'autumn', nature = PLAIN) =>
  seasonalTreeLook({ from: season, to: season, amount: 0 }, nature)

describe('seasonalTreeLook', () => {
  it('is snowy and bare in winter, budding in spring, green in summer, its own colour in autumn', () => {
    expect(look('winter')).toMatchObject({ leaves: 0, snow: 1 })
    expect(look('spring')).toMatchObject({ leaves: 0, buds: 1 })
    expect(look('summer')).toMatchObject({ leaves: 1, colour: 'var(--leaf-summer)' })
    expect(look('autumn')).toMatchObject({ leaves: 1, colour: 'var(--leaf-autumn)' })
  })

  it('has pink blossoms on bare branches in spring if it is a blossoming tree', () => {
    expect(look('spring', { ...PLAIN, blossoms: true })).toMatchObject({
      leaves: 0,
      buds: 1,
      blossomBuds: true,
    })
    expect(look('spring')).toMatchObject({ blossomBuds: false })
  })

  it('grows its crown in the summer colour, not some in-between one', () => {
    const changing = seasonalTreeLook({ from: 'spring', to: 'summer', amount: 0.5 }, PLAIN)
    expect(changing).toMatchObject({ leaves: 0.5, buds: 0.5, colour: 'var(--leaf-summer)' })
  })
})

describe('treeNature', () => {
  it('makes about the asked share of trees blossom, the same every time', () => {
    const xs = Array.from({ length: 1000 }, (_tree, index) => index * 37)
    const blossoming = xs.filter((x) => treeNature(x, { blossomShare: 0.2 }).blossoms).length
    expect(blossoming).toBeGreaterThan(150)
    expect(blossoming).toBeLessThan(250)
    expect(treeNature(1234, { blossomShare: 0.2 })).toEqual(treeNature(1234, { blossomShare: 0.2 }))
  })
})
