import { describe, expect, it } from 'vitest'
import { isNewName, namesWritten, withName } from './names.ts'

const known = ['Anna', 'Ben']

describe('isNewName', () => {
  it('knows a name whatever its capitals', () => {
    expect(isNewName('anna', known)).toBe(false)
    expect(isNewName('Chidi', known)).toBe(true)
  })
})

describe('withName', () => {
  it('writes a known name the way it is known', () => {
    expect(withName([], ' anna ', { known })).toEqual(['Anna'])
  })

  it('never adds the same name twice, nor an empty one', () => {
    expect(withName(['Anna'], 'ANNA', { known })).toEqual(['Anna'])
    expect(withName(['Anna'], '  ', { known })).toEqual(['Anna'])
  })

  it('adds a new name as it was written', () => {
    expect(withName(['Anna'], 'Chidi', { known })).toEqual(['Anna', 'Chidi'])
  })

  it('keeps only the newest name in a field of one', () => {
    expect(withName(['Halifax'], 'Toronto', { known: [], single: true })).toEqual(['Toronto'])
  })
})

describe('namesWritten', () => {
  it('applies the rules to names written in order', () => {
    expect(namesWritten(['anna', 'Chidi', 'Anna'], { known })).toEqual(['Anna', 'Chidi'])
    expect(namesWritten(['Halifax', 'Toronto'], { known: [], single: true })).toEqual(['Toronto'])
  })
})
