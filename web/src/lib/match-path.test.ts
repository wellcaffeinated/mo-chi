import { describe, expect, it } from 'vitest'
import { matchPath } from './match-path.ts'

describe('matchPath', () => {
  it('matches static and parameter segments', () => {
    expect(matchPath('/', '/')).toEqual({})
    expect(matchPath('/moments/:id', '/moments/m_abc')).toEqual({ id: 'm_abc' })
    expect(matchPath('/tags/:kind/:slug', '/tags/person/zo%C3%AB')).toEqual({
      kind: 'person',
      slug: 'zoë',
    })
  })

  it('rejects other paths', () => {
    expect(matchPath('/moments/:id', '/moments')).toBeNull()
    expect(matchPath('/people', '/places')).toBeNull()
  })
})
