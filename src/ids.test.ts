import { describe, expect, it } from 'vitest'
import { createSeededRandomBytes } from './deps.ts'
import { createIdGenerator } from './ids.ts'

describe('createIdGenerator', () => {
  it('makes prefixed 8-character base32 ids', () => {
    const newId = createIdGenerator(createSeededRandomBytes(1))
    expect(newId('m')).toMatch(/^m_[a-z2-7]{8}$/)
    expect(newId('t')).toMatch(/^t_[a-z2-7]{8}$/)
  })

  it('is deterministic for a seed', () => {
    const first = createIdGenerator(createSeededRandomBytes(7))
    const second = createIdGenerator(createSeededRandomBytes(7))
    expect([first('m'), first('m')]).toEqual([second('m'), second('m')])
  })
})
