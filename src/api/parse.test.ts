import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { InputError } from '../errors.ts'
import { parseMomentQuery, parseWith, zodMessage } from './parse.ts'

function query(text: string) {
  return parseMomentQuery(new URLSearchParams(text))
}

describe('parseMomentQuery', () => {
  it('returns an empty input for no params', () => {
    expect(query('')).toEqual({})
  })

  it('collects repeatable params into arrays, and keeps one place', () => {
    expect(query('people=Maya&people=Sam&moods=happy&tags=x&tags=y&place=Home')).toEqual({
      people: ['Maya', 'Sam'],
      moods: ['happy'],
      tags: ['x', 'y'],
      place: 'Home',
    })
  })

  it('converts numbers, booleans and order', () => {
    expect(query('highlight=true&order=oldest&limit=5&offset=10&from=2020&to=2021-05')).toEqual({
      highlight: true,
      order: 'oldest',
      limit: 5,
      offset: 10,
      from: '2020',
      to: '2021-05',
    })
  })

  it('rejects a non-numeric limit with a readable message', () => {
    expect(() => query('limit=lots')).toThrow(InputError)
    expect(() => query('limit=lots')).toThrow(/limit: must be a whole number/)
  })

  it('rejects an unknown order, boolean and param', () => {
    expect(() => query('order=sideways')).toThrow(/order/)
    expect(() => query('highlight=yes')).toThrow(/highlight/)
    expect(() => query('colour=red')).toThrow(/colour/)
  })
})

describe('parseWith', () => {
  const schema = z.object({ name: z.string(), nested: z.object({ age: z.number() }) })

  it('returns parsed data', () => {
    expect(parseWith(schema, { name: 'a', nested: { age: 1 } })).toEqual({
      name: 'a',
      nested: { age: 1 },
    })
  })

  it('throws an InputError naming the failing paths', () => {
    expect(() => parseWith(schema, { name: 1, nested: {} })).toThrow(InputError)
    expect(() => parseWith(schema, { name: 1, nested: {} })).toThrow(/name: .*; nested\.age: /)
  })
})

describe('zodMessage', () => {
  it('omits the path prefix for a root-level failure', () => {
    const result = z.string().safeParse(1)
    if (result.success) throw new Error('expected failure')
    expect(zodMessage(result.error)).toBe('Invalid input: expected string, received number')
  })
})
