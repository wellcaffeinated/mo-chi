import { describe, expect, it } from 'vitest'
import {
  changesFromForm,
  checkForm,
  firstGrapheme,
  formFromName,
  hasChanges,
  mergeQuestion,
  type NameFields,
  parseCoordinate,
  visibleLength,
} from './name-form.ts'
import { kindFromPath, type NameKindInfo } from './name-kinds.ts'

function kind(path: string): NameKindInfo {
  const info = kindFromPath(path)
  if (!info) throw new Error(`no kind ${path}`)
  return info
}
const people = kind('people')
const places = kind('places')
const moods = kind('moods')
const tags = kind('tags')

const gym: NameFields = { name: 'Gym', emoji: '🧗', description: 'Climbing', lat: 43.7, lng: -79.3 }

describe('formFromName', () => {
  it('turns empty values into empty inputs', () => {
    expect(formFromName({ name: 'Joy', emoji: null, valence: null })).toEqual({
      name: 'Joy',
      emoji: '',
      description: '',
      lat: '',
      lng: '',
      valence: null,
    })
  })
})

describe('visibleLength', () => {
  it('counts a flag and a family as one', () => {
    expect(visibleLength('')).toBe(0)
    expect(visibleLength('🧗')).toBe(1)
    expect(visibleLength('🇨🇦')).toBe(1)
    expect(visibleLength('👨‍👩‍👧')).toBe(1)
    expect(visibleLength('🧗🙂')).toBe(2)
  })
})

describe('firstGrapheme', () => {
  it('keeps one character as a person sees it', () => {
    expect(firstGrapheme('🧗')).toBe('🧗')
    expect(firstGrapheme('🇨🇦')).toBe('🇨🇦')
    expect(firstGrapheme('👨‍👩‍👧')).toBe('👨‍👩‍👧')
  })
  it('keeps only the first of several', () => {
    expect(firstGrapheme('🧗🙂')).toBe('🧗')
    expect(firstGrapheme('🌸  ')).toBe('🌸')
  })
  it('is empty for empty text', () => {
    expect(firstGrapheme('')).toBe('')
  })
})

describe('parseCoordinate', () => {
  it('is null when blank', () => {
    expect(parseCoordinate('  ')).toBeNull()
    expect(parseCoordinate('-79.5')).toBe(-79.5)
  })
})

describe('checkForm', () => {
  const ok = formFromName(gym)
  it('passes a saved name', () => {
    expect(checkForm(ok, places)).toEqual({})
  })
  it('needs a name', () => {
    expect(checkForm({ ...ok, name: '  ' }, places).name).toBeDefined()
  })
  it('allows at most one emoji', () => {
    expect(checkForm({ ...ok, emoji: '🧗🙂' }, places).emoji).toBeDefined()
    expect(checkForm({ ...ok, emoji: '' }, places).emoji).toBeUndefined()
  })
  it('needs both coordinates or neither', () => {
    expect(checkForm({ ...ok, lng: '' }, places).lng).toMatch(/together/)
    expect(checkForm({ ...ok, lat: '' }, places).lat).toMatch(/together/)
    expect(checkForm({ ...ok, lat: '', lng: '' }, places)).toEqual({})
  })
  it('keeps coordinates in range and numeric', () => {
    expect(checkForm({ ...ok, lat: '91' }, places).lat).toMatch(/90/)
    expect(checkForm({ ...ok, lng: '-180.5' }, places).lng).toMatch(/180/)
    expect(checkForm({ ...ok, lat: '90', lng: '-180' }, places)).toEqual({})
    expect(checkForm({ ...ok, lat: 'north' }, places).lat).toMatch(/number/)
  })
  it('ignores coordinates for kinds without them', () => {
    expect(checkForm({ ...ok, lat: '999' }, people)).toEqual({})
  })
  it('wants a whole valence from -5 to 5, or none', () => {
    const mood = formFromName({ name: 'Joy', emoji: null, valence: 2 })
    expect(checkForm(mood, moods)).toEqual({})
    expect(checkForm({ ...mood, valence: null }, moods)).toEqual({})
    expect(checkForm({ ...mood, valence: 6 }, moods).valence).toBeDefined()
    expect(checkForm({ ...mood, valence: -5.5 }, moods).valence).toBeDefined()
    expect(checkForm({ ...mood, valence: 1.5 }, moods).valence).toBeDefined()
  })
})

describe('changesFromForm', () => {
  const saved = formFromName(gym)
  it('is empty when nothing changed', () => {
    expect(hasChanges(changesFromForm(gym, saved, places))).toBe(false)
  })
  it('sends only the changed fields', () => {
    expect(changesFromForm(gym, { ...saved, name: ' Big Gym ' }, places)).toEqual({
      newName: 'Big Gym',
    })
    expect(changesFromForm(gym, { ...saved, description: 'Bouldering' }, places)).toEqual({
      description: 'Bouldering',
    })
  })
  it('clears an emoji with null', () => {
    expect(changesFromForm(gym, { ...saved, emoji: '' }, places)).toEqual({ emoji: null })
  })
  it('sends both coordinates when one changes, and nulls when cleared', () => {
    expect(changesFromForm(gym, { ...saved, lat: '44' }, places)).toEqual({ lat: 44, lng: -79.3 })
    expect(changesFromForm(gym, { ...saved, lat: '', lng: '' }, places)).toEqual({
      lat: null,
      lng: null,
    })
  })
  it('does not send fields a kind does not have', () => {
    const tag = { name: 'maya', emoji: null }
    const changed = { ...formFromName(tag), description: 'x', lat: '1', lng: '1', valence: 3 }
    expect(changesFromForm(tag, changed, tags)).toEqual({})
  })
  it('sends a valence, or null for none', () => {
    const joy = { name: 'Joy', emoji: null, valence: 2 }
    expect(changesFromForm(joy, { ...formFromName(joy), valence: 4 }, moods)).toEqual({
      valence: 4,
    })
    expect(changesFromForm(joy, { ...formFromName(joy), valence: null }, moods)).toEqual({
      valence: null,
    })
  })
  it('treats a case-only edit of a tag as no rename', () => {
    const tag = { name: 'climbing', emoji: null }
    expect(changesFromForm(tag, { ...formFromName(tag), name: 'Climbing' }, tags)).toEqual({})
    expect(changesFromForm(tag, { ...formFromName(tag), name: 'bouldering' }, tags)).toEqual({
      newName: 'bouldering',
    })
  })
})

describe('mergeQuestion', () => {
  it('asks in plain words and says it cannot be undone', () => {
    expect(
      mergeQuestion({
        info: people,
        from: { name: 'Maya R.', momentCount: 12 },
        into: 'Maya',
      }),
    ).toBe('Move all 12 moments with Maya R. to Maya, and remove Maya R.? This cannot be undone.')
  })
  it('says "the 1 moment" for one', () => {
    expect(
      mergeQuestion({ info: places, from: { name: 'Gym', momentCount: 1 }, into: 'Club' }),
    ).toMatch(/^Move the 1 moment at Gym to Club/)
  })
})
