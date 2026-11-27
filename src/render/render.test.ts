import { describe, expect, it } from 'vitest'
import { BARE_MOMENT, MAYA_MOMENT, mood, person, place, tag } from '../../test/names.ts'
import type { Story } from '../contracts.ts'
import { displayDate } from './dates.ts'
import { renderMomentFull, renderMomentLine } from './moment.ts'
import { renderNameList, renderNameUpdate, renderWriteResult } from './names.ts'
import { renderMomentPage, renderPageHeader } from './page.ts'
import { renderStory } from './story.ts'

const NOTHING_CREATED = { people: [], places: [], moods: [], tags: [] }

describe('displayDate', () => {
  it('keeps the precision that was recorded', () => {
    expect(displayDate('2019')).toBe('2019')
    expect(displayDate('2019-03')).toBe('March 2019')
    expect(displayDate('2019-03-14')).toBe('Thu 14 Mar 2019')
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
highlight: true
place: Joe Rockheads
people: [Maya, Jasper]
moods: [excited, nervous]
tags: [climbing]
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

  it('writes a missing place as null, and quotes what YAML would misread', () => {
    expect(renderMomentFull(BARE_MOMENT)).toBe(`---
id: m_bareaaaa
title: "Quiet: a day"
date: 2019
highlight: false
place: null
people: []
moods: []
tags: []
photos: []
author: jasper@example.com
source: mcp
created: 2026-11-28T02:14:09Z
updated: 2026-11-28T02:14:09Z
---

`)
  })
})

describe('renderMomentLine', () => {
  it('writes two lines, with the face for the average valence', () => {
    expect(renderMomentLine(MAYA_MOMENT)).toBe(
      `- 2019-03-14 · **Met Maya at the climbing gym** (m_7f3k2a9q) · 😄5 · ★
  Joe Rockheads · Maya, Jasper · excited, nervous · #climbing · 2 photos`,
    )
  })

  it('leaves out the face when no mood has a valence', () => {
    const line = renderMomentLine({ ...BARE_MOMENT, moods: [mood('odd')] })
    expect(line).toBe('- 2019 · **Quiet: a day** (m_bareaaaa)\n  odd')
  })

  it('drops the second line when there is nothing for it', () => {
    expect(renderMomentLine(BARE_MOMENT)).toBe('- 2019 · **Quiet: a day** (m_bareaaaa)')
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
      'Showing 1–1 of 1 moments.\n\n- 2019 · **Quiet: a day** (m_bareaaaa)',
    )
    expect(renderMomentPage(page, { detail: 'full' })).toContain('id: m_bareaaaa')
  })
})

describe('renderStory', () => {
  it('tells the story with a summary and the moments', () => {
    const story: Story = {
      subject: { kind: 'person', item: person('Maya', { description: 'Climbing partner' }) },
      count: 1,
      first: MAYA_MOMENT,
      latest: MAYA_MOMENT,
      oftenWith: [{ item: person('Jasper'), count: 1 }],
      places: [{ item: place('Joe Rockheads'), count: 1 }],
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

${renderMomentLine(MAYA_MOMENT)}`)
  })

  it('heads a tag story with the tag', () => {
    const story: Story = {
      subject: { kind: 'tag', item: tag('climbing', '🧗') },
      count: 0,
      first: null,
      latest: null,
      oftenWith: [],
      places: [],
      moments: [],
    }
    expect(renderStory(story)).toBe('# 🧗 #climbing (tag)\n\n- 0 moments')
  })
})

describe('renderNameList', () => {
  it('groups by kind with counts and details', () => {
    const text = renderNameList({
      people: [{ ...person('Maya', { description: 'Climbing partner' }), momentCount: 3 }],
      places: [{ ...place('Gym', { lat: 43.7, lng: -79.34 }), momentCount: 2 }],
      moods: [
        { ...mood('excited', 4, { emoji: '🤩' }), momentCount: 1 },
        { ...mood('odd'), momentCount: 0 },
      ],
      tags: [{ ...tag('climbing', '🧗'), momentCount: 1 }],
    })
    expect(text).toBe(`## People
- Maya (3 moments) — Climbing partner

## Places
- Gym (2 moments) · 43.7, -79.34

## Moods
- 🤩 excited (+4, 1 moment)
- odd (no valence, 0 moments)

## Tags
- 🧗 #climbing (1 moment)`)
  })

  it('says when there is nothing yet', () => {
    expect(renderNameList({ people: [] })).toBe('Nothing named yet.')
  })
})

describe('renderNameUpdate', () => {
  it('shows the details of one name and says what a merge did', () => {
    const named = { kind: 'mood', item: mood('sad', -3) } as const
    expect(renderNameUpdate(named)).toBe('**sad** (mood)\nvalence: -3')
    expect(renderNameUpdate(named, 'blue')).toContain('Merged mood "blue" into "sad"')
  })
})

describe('renderWriteResult', () => {
  it('lists what the write created, per kind', () => {
    const text = renderWriteResult({
      moment: BARE_MOMENT,
      created: { ...NOTHING_CREATED, people: ['Mya'], tags: ['climbing'] },
    })
    expect(text).toContain('Created new people "Mya"; tags "climbing".')
  })

  it('adds nothing when nothing was created', () => {
    expect(renderWriteResult({ moment: BARE_MOMENT, created: NOTHING_CREATED })).toBe(
      renderMomentFull(BARE_MOMENT),
    )
  })
})
