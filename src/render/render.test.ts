import { describe, expect, it } from 'vitest'
import type { Story } from '../contracts.ts'
import type { MomentView, Tag, TagWithCount } from '../model.ts'
import { displayDate, displaySpan } from './dates.ts'
import { renderMomentFull, renderMomentLine } from './moment.ts'
import { renderMomentPage, renderPageHeader } from './page.ts'
import { renderStory } from './story.ts'
import { renderTagList, renderWriteResult } from './tags.ts'

function tag(kind: Tag['kind'], name: string, extra: Partial<Tag> = {}): Tag {
  return {
    id: `t_${name}`,
    kind,
    name,
    slug: name.toLowerCase(),
    description: '',
    emoji: null,
    lat: null,
    lng: null,
    createdAt: '2026-11-28T02:14:09Z',
    ...extra,
  }
}

const MAYA_MOMENT: MomentView = {
  id: 'm_7f3k2a9q',
  title: 'Met Maya at the climbing gym',
  occurredOn: '2019-03-14',
  endsOn: null,
  note: 'Maya talked me into trying the purple route...',
  mood: 4,
  highlight: true,
  author: 'jasper@example.com',
  source: 'mcp',
  createdAt: '2026-11-28T02:14:09Z',
  updatedAt: '2026-11-28T02:14:09Z',
  people: [tag('person', 'Maya'), tag('person', 'Jasper')],
  places: [tag('place', 'Joe Rockheads')],
  themes: [tag('theme', 'climbing')],
  photos: [
    { id: 'a_x81kq2mz', caption: 'First time on the purple route', contentType: 'image/jpeg' },
    { id: 'a_y92lr3na', caption: '', contentType: 'image/jpeg' },
  ],
}

const BARE_MOMENT: MomentView = {
  ...MAYA_MOMENT,
  id: 'm_bare0000',
  title: 'Quiet: a day',
  occurredOn: '2019',
  mood: null,
  highlight: false,
  note: '',
  people: [],
  places: [],
  themes: [],
  photos: [],
}

describe('displayDate', () => {
  it('keeps the precision that was recorded', () => {
    expect(displayDate('2019')).toBe('2019')
    expect(displayDate('2019-03')).toBe('March 2019')
    expect(displayDate('2019-03-14')).toBe('Thu 14 Mar 2019')
  })

  it('shows a span', () => {
    expect(displaySpan('2019-03-14', '2019-03-16')).toBe('Thu 14 Mar 2019 to Sat 16 Mar 2019')
    expect(displaySpan('2019', null)).toBe('2019')
  })
})

describe('renderMomentFull', () => {
  it('writes the export format', () => {
    expect(
      renderMomentFull(MAYA_MOMENT, {
        photos: [
          {
            file: '../photos/a_x81kq2mz.jpg',
            caption: 'First time on the purple route',
            filename: 'purple.jpg',
            contentType: 'image/jpeg',
            position: 0,
            createdAt: '2026-11-28T02:14:09Z',
          },
        ],
      }),
    ).toBe(`---
id: m_7f3k2a9q
title: Met Maya at the climbing gym
date: 2019-03-14
mood: 4
highlight: true
people: [Maya, Jasper]
places: [Joe Rockheads]
themes: [climbing]
photos:
  - file: ../photos/a_x81kq2mz.jpg
    caption: First time on the purple route
    filename: purple.jpg
    content_type: image/jpeg
    position: 0
    created: 2026-11-28T02:14:09Z
author: jasper@example.com
source: mcp
created: 2026-11-28T02:14:09Z
updated: 2026-11-28T02:14:09Z
---
Maya talked me into trying the purple route...
`)
  })

  it('leaves out ends_on and mood when unset, and quotes what YAML would misread', () => {
    expect(renderMomentFull(BARE_MOMENT)).toBe(`---
id: m_bare0000
title: "Quiet: a day"
date: 2019
highlight: false
people: []
places: []
themes: []
photos: []
author: jasper@example.com
source: mcp
created: 2026-11-28T02:14:09Z
updated: 2026-11-28T02:14:09Z
---

`)
  })

  it('writes ends_on for a span', () => {
    const text = renderMomentFull({ ...MAYA_MOMENT, endsOn: '2019-03-16' })
    expect(text).toContain('date: 2019-03-14\nends_on: 2019-03-16\nmood: 4')
  })
})

describe('renderMomentLine', () => {
  it('writes two lines', () => {
    expect(renderMomentLine(MAYA_MOMENT)).toBe(
      `- 2019-03-14 · **Met Maya at the climbing gym** (m_7f3k2a9q) · 🙂4 · ★
  Maya, Jasper · Joe Rockheads · #climbing · 2 photos`,
    )
  })

  it('drops the second line when there is nothing for it', () => {
    expect(renderMomentLine(BARE_MOMENT)).toBe('- 2019 · **Quiet: a day** (m_bare0000)')
  })

  it('shows a span', () => {
    expect(renderMomentLine({ ...BARE_MOMENT, endsOn: '2020' })).toContain('2019 → 2020')
  })
})

describe('page header', () => {
  it('says which items are shown', () => {
    expect(renderPageHeader({ items: [1, 2, 3], total: 45, offset: 20 })).toBe(
      'Showing 21–23 of 45 moments.',
    )
  })

  it('says when nothing matched or the offset is past the end', () => {
    expect(renderPageHeader({ items: [], total: 0, offset: 0 })).toBe('No moments found.')
    expect(renderPageHeader({ items: [], total: 5, offset: 10 })).toBe(
      'No moments at offset 10; there are 5 in total.',
    )
  })

  it('puts the header above list lines or full moments', () => {
    const page = { items: [BARE_MOMENT], total: 1, offset: 0 }
    expect(renderMomentPage(page, { detail: 'list' })).toBe(
      'Showing 1–1 of 1 moments.\n\n- 2019 · **Quiet: a day** (m_bare0000)',
    )
    expect(renderMomentPage(page, { detail: 'full' })).toContain('id: m_bare0000')
  })
})

describe('renderStory', () => {
  it('tells the story with a summary and the moments', () => {
    const story: Story = {
      tag: tag('person', 'Maya', { description: 'Climbing partner' }),
      count: 1,
      first: MAYA_MOMENT,
      latest: MAYA_MOMENT,
      oftenWith: [{ tag: tag('person', 'Jasper'), count: 1 }],
      places: [{ tag: tag('place', 'Joe Rockheads'), count: 1 }],
      moments: [MAYA_MOMENT],
    }
    expect(renderStory(story)).toBe(`# Maya (person)

- Climbing partner
- 1 moment
- First: Thu 14 Mar 2019, Met Maya at the climbing gym (m_7f3k2a9q)
- Latest: Thu 14 Mar 2019, Met Maya at the climbing gym (m_7f3k2a9q)
- Often with: Jasper (1)
- Places: Joe Rockheads (1)

## Moments, oldest first

- 2019-03-14 · **Met Maya at the climbing gym** (m_7f3k2a9q) · 🙂4 · ★
  Maya, Jasper · Joe Rockheads · #climbing · 2 photos`)
  })
})

describe('renderTagList', () => {
  it('groups by kind with counts and descriptions', () => {
    const tags: TagWithCount[] = [
      { ...tag('person', 'Maya', { description: 'Climbing partner' }), momentCount: 3 },
      { ...tag('theme', 'climbing', { emoji: '🧗' }), momentCount: 1 },
    ]
    expect(renderTagList(tags)).toBe(`## People
- Maya (3 moments) — Climbing partner

## Themes
- 🧗 climbing (1 moment)`)
  })
})

describe('renderWriteResult', () => {
  it('lists tags the write created', () => {
    const text = renderWriteResult({
      moment: BARE_MOMENT,
      createdTags: [{ kind: 'person', name: 'Mya' }],
    })
    expect(text).toContain('Created new tags: person "Mya".')
  })

  it('adds nothing when no tag was created', () => {
    expect(renderWriteResult({ moment: BARE_MOMENT, createdTags: [] })).toBe(
      renderMomentFull(BARE_MOMENT),
    )
  })
})
