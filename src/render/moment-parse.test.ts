import { describe, expect, it } from 'vitest'
import type { MomentView } from '../model.ts'
import { renderMomentFull } from './moment.ts'
import { parseMomentMarkdown } from './moment-parse.ts'

const BASE: MomentView = {
  id: 'm_7f3k2a9q',
  title: 'Met Maya at the climbing gym',
  occurredOn: '2019-03-14',
  endsOn: null,
  note: 'Maya talked me into it.',
  mood: 4,
  highlight: true,
  author: 'jasper@example.com',
  source: 'mcp',
  createdAt: '2026-11-28T02:14:09.000Z',
  updatedAt: '2026-11-29T10:00:00.000Z',
  people: [],
  places: [],
  themes: [],
  photos: [],
}

function tag(kind: 'person' | 'place' | 'theme', name: string) {
  return {
    id: `t_${name}`,
    kind,
    name,
    slug: name,
    description: '',
    emoji: null,
    lat: null,
    lng: null,
    createdAt: '2026-11-28T02:14:09.000Z',
  }
}

function roundTrip(moment: MomentView, photos = [] as Parameters<typeof renderMomentFull>[1]) {
  return parseMomentMarkdown(renderMomentFull(moment, photos))
}

describe('parseMomentMarkdown', () => {
  it('reads back what renderMomentFull wrote', () => {
    const moment = {
      ...BASE,
      endsOn: '2019-03-16',
      people: [tag('person', 'Maya'), tag('person', 'Zoë, "Z" [x]')],
      places: [tag('place', 'Joe Rockheads')],
      themes: [tag('theme', 'climbing')],
    }
    const parsed = roundTrip(moment, {
      photos: [
        {
          file: '../photos/a_x81kq2mz.jpg',
          caption: 'First time: "purple"',
          filename: 'purple route.jpg',
          contentType: 'image/jpeg',
          position: 3,
          createdAt: '2026-11-28T02:15:00.000Z',
        },
      ],
    })
    expect(parsed.moment).toEqual({
      id: moment.id,
      title: moment.title,
      occurredOn: '2019-03-14',
      endsOn: '2019-03-16',
      note: moment.note,
      mood: 4,
      highlight: true,
      author: moment.author,
      source: 'mcp',
      createdAt: moment.createdAt,
      updatedAt: moment.updatedAt,
    })
    expect(parsed.people).toEqual(['Maya', 'Zoë, "Z" [x]'])
    expect(parsed.places).toEqual(['Joe Rockheads'])
    expect(parsed.themes).toEqual(['climbing'])
    expect(parsed.photos).toEqual([
      {
        id: 'a_x81kq2mz',
        path: 'photos/a_x81kq2mz.jpg',
        caption: 'First time: "purple"',
        filename: 'purple route.jpg',
        contentType: 'image/jpeg',
        position: 3,
        createdAt: '2026-11-28T02:15:00.000Z',
      },
    ])
  })

  it.each([
    ['empty', ''],
    ['one trailing newline', 'a line\n'],
    ['leading blank lines', '\n\nstarts late'],
    ['front-matter-like text', 'before\n---\ntitle: fake\n---\nafter\n---\n'],
    ['a note that is only a rule', '---'],
    ['windows line endings', 'one\r\ntwo\r\n'],
  ])('keeps a note exactly: %s', (_name, note) => {
    expect(roundTrip({ ...BASE, note }).moment.note).toBe(note)
  })

  it.each(['2019', '0999', '2019-03', '2019-03-14'])('keeps the date %s', (date) => {
    const { moment } = roundTrip({ ...BASE, occurredOn: date, endsOn: date })
    expect(moment.occurredOn).toBe(date)
    expect(moment.endsOn).toBe(date)
  })

  it('keeps an empty mood and no span', () => {
    const { moment } = roundTrip({ ...BASE, mood: null, highlight: false, title: '.inf' })
    expect(moment.mood).toBeNull()
    expect(moment.endsOn).toBeNull()
    expect(moment.highlight).toBe(false)
    expect(moment.title).toBe('.inf')
  })

  it('explains a file that is not a moment', () => {
    expect(() => parseMomentMarkdown('just text')).toThrow(/front matter/)
    expect(() => parseMomentMarkdown('---\nid: m_1\n')).toThrow(/never closed/)
    expect(() => parseMomentMarkdown('---\nid: [\n---\n')).toThrow(/YAML/)
    expect(() => parseMomentMarkdown('---\nid: m_1\n---\n')).toThrow(/title/)
  })

  it('refuses a bad date or a photo outside photos/', () => {
    const bad = renderMomentFull({ ...BASE, occurredOn: '2019-13-01' })
    expect(() => parseMomentMarkdown(bad)).toThrow(/not a date/)
    const outside = renderMomentFull(BASE, {
      photos: [
        {
          file: '../secret/a_1.jpg',
          caption: '',
          filename: 'a.jpg',
          contentType: 'image/jpeg',
          position: 0,
          createdAt: '2026-11-28T02:15:00.000Z',
        },
      ],
    })
    expect(() => parseMomentMarkdown(outside)).toThrow(/should start with/)
  })
})
