import { describe, expect, it } from 'vitest'
import { mood, person, place, tag } from '../../test/names.ts'
import {
  parseMoodsFile,
  parsePeopleFile,
  parsePlacesFile,
  parseTagsFile,
  renderMoodsFile,
  renderPeopleFile,
  renderPlacesFile,
  renderTagsFile,
} from './names-files.ts'

describe('names files', () => {
  it('reads back every field of every row', () => {
    const people = [person('Maya'), person('Zoë: "Z"', { description: 'yes', emoji: '🧗' })]
    const places = [place('Gym', { lat: 43.7, lng: -79.34 }), place('null')]
    const moods = [mood('happy', 4, { emoji: '😊' }), mood('odd'), mood('sad', -3)]
    const tags = [tag('climbing', '🧗'), tag('true')]
    expect(parsePeopleFile(renderPeopleFile(people))).toEqual(people)
    expect(parsePlacesFile(renderPlacesFile(places))).toEqual(places)
    expect(parseMoodsFile(renderMoodsFile(moods))).toEqual(moods)
    expect(parseTagsFile(renderTagsFile(tags))).toEqual(tags)
  })

  it('writes an empty list', () => {
    expect(renderPeopleFile([])).toBe('people: []\n')
    expect(parsePeopleFile('people: []\n')).toEqual([])
  })

  it('names the field that is wrong', () => {
    expect(() => parsePeopleFile('people:\n  - id: p_1\n')).toThrow(/people\.0/)
    const tooHappy = renderMoodsFile([mood('happy', 4)]).replace('valence: 4', 'valence: 9')
    expect(() => parseMoodsFile(tooHappy)).toThrow(/valence/)
  })
})
