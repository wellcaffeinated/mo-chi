import { describe, expect, it } from 'vitest'
import {
  blankDraft,
  type DraftPhoto,
  draftToDemoMoment,
  draftToMomentUpdate,
  draftToNewMoment,
  feltMoods,
  hasChanges,
  momentToDraft,
  problemsWith,
  readyPhotos,
  replacePhoto,
  savedPhotos,
  withoutPhoto,
  withPrecision,
} from './mochi-draft.ts'

const TODAY = new Date(2026, 10, 29)

const preparing = (id: string): DraftPhoto => ({ status: 'preparing', id, filename: `${id}.heic` })
const failed = (id: string): DraftPhoto => ({
  status: 'failed',
  id,
  filename: `${id}.png`,
  problem: 'nope',
})
const ready = (id: string): DraftPhoto => ({
  status: 'ready',
  id,
  filename: `${id}.jpg`,
  blob: new Blob([id], { type: 'image/jpeg' }),
  previewUrl: `blob:${id}`,
})

const saved = (id: string): DraftPhoto => ({
  status: 'saved',
  id,
  caption: `${id} caption`,
  url: `/api/attachments/${id}`,
})

describe('blankDraft', () => {
  it('starts today with nothing else', () => {
    expect(blankDraft(TODAY)).toEqual({
      title: '',
      date: '2026-11-29',
      moods: [],
      people: [],
      place: '',
      tags: [],
      note: '',
      photos: [],
    })
  })
})

describe('draftToNewMoment', () => {
  it('leaves out everything that is empty', () => {
    const input = draftToNewMoment({ ...blankDraft(TODAY), title: '  Ramen  ', note: '  \n ' })
    expect(input).toEqual({ title: 'Ramen', date: '2026-11-29' })
  })

  it('leaves the photos out: they are uploaded once the moment exists', () => {
    const input = draftToNewMoment({ ...blankDraft(TODAY), title: 'x', photos: [ready('a')] })
    expect(input).toEqual({ title: 'x', date: '2026-11-29' })
  })

  it('trims, drops blanks and repeats, and keeps the date precision', () => {
    const input = draftToNewMoment({
      title: 'Back home',
      date: '2019-03',
      moods: [' happy ', 'happy', ''],
      people: ['Sam', ' Sam '],
      place: ' Lisbon ',
      tags: ['trip'],
      note: ' a note ',
      photos: [],
    })
    expect(input).toEqual({
      title: 'Back home',
      date: '2019-03',
      note: 'a note',
      place: 'Lisbon',
      people: ['Sam'],
      moods: ['happy'],
      tags: ['trip'],
    })
  })
})

describe('draftToDemoMoment', () => {
  it('gives each mood its valence, or none for a new one', () => {
    const moment = draftToDemoMoment(
      { ...blankDraft(TODAY), title: 'x', moods: ['happy', 'wistful'], place: 'Park' },
      { id: 'new-1', valenceOf: (name) => (name === 'happy' ? 4 : null) },
    )
    expect(moment).toEqual({
      id: 'new-1',
      title: 'x',
      date: '2026-11-29',
      moods: [
        { name: 'happy', valence: 4 },
        { name: 'wistful', valence: null },
      ],
      tags: [],
      people: [],
      place: 'Park',
      note: '',
      photos: [],
      highlight: false,
    })
  })

  it('carries the ready photos with their pictures, and leaves the others out', () => {
    const moment = draftToDemoMoment(
      { ...blankDraft(TODAY), title: 'x', photos: [ready('a'), preparing('b'), ready('c')] },
      { id: 'new-1', valenceOf: () => null },
    )
    expect(moment.photos).toEqual([
      { caption: '', url: 'blob:a' },
      { caption: '', url: 'blob:c' },
    ])
  })
})

describe('problemsWith', () => {
  it('needs a title', () => {
    const problems = problemsWith({ ...blankDraft(TODAY), title: '   ' }, TODAY)
    expect(problems.map((problem) => problem.field)).toEqual(['title'])
  })

  it('accepts today, a past month and a past year', () => {
    for (const date of ['2026-11-29', '2019-03', '2019', '2026-11', '2026']) {
      expect(problemsWith({ ...blankDraft(TODAY), title: 'x', date }, TODAY)).toEqual([])
    }
  })

  it('refuses a day that has not come yet, and a date that is not one', () => {
    for (const date of ['2026-11-30', '2026-12', '2027', 'soon', '2026-02-30', '']) {
      const problems = problemsWith({ ...blankDraft(TODAY), title: 'x', date }, TODAY)
      expect(problems.map((problem) => problem.field)).toEqual(['date'])
    }
  })
})

describe('problemsWith photos', () => {
  const withPhotos = (photos: DraftPhoto[]) =>
    problemsWith({ ...blankDraft(TODAY), title: 'x', photos }, TODAY)

  it('lets ready photos through', () => {
    expect(withPhotos([ready('a'), ready('b')])).toEqual([])
  })

  it('waits for a photo that is still being prepared', () => {
    const problems = withPhotos([ready('a'), preparing('b')])
    expect(problems.map((problem) => problem.field)).toEqual(['photos'])
  })

  it('wants a failed photo taken off', () => {
    const problems = withPhotos([failed('a'), ready('b')])
    expect(problems.map((problem) => problem.field)).toEqual(['photos'])
  })

  it('says one thing about the photos, even when several are wrong', () => {
    expect(withPhotos([preparing('a'), failed('b')])).toHaveLength(1)
  })
})

describe('photo lists', () => {
  it('readyPhotos keeps only the ready ones, in order', () => {
    const photos = [ready('a'), failed('b'), preparing('c'), ready('d')]
    expect(readyPhotos({ photos }).map((photo) => photo.id)).toEqual(['a', 'd'])
  })

  it('replacePhoto swaps one by id and ignores one that is gone', () => {
    const photos = [preparing('a'), preparing('b')]
    expect(replacePhoto(photos, ready('b')).map((photo) => photo.status)).toEqual([
      'preparing',
      'ready',
    ])
    expect(replacePhoto(photos, ready('zzz'))).toEqual(photos)
  })

  it('withoutPhoto takes one off', () => {
    expect(withoutPhoto([ready('a'), ready('b')], 'a').map((photo) => photo.id)).toEqual(['b'])
  })
})

describe('hasChanges', () => {
  const untouched = blankDraft(TODAY)

  it('is false for the slip as it opened, even with stray spaces', () => {
    expect(hasChanges({ ...untouched, title: '  ', place: ' ' }, untouched)).toBe(false)
  })

  it('is true once anything is typed or picked', () => {
    expect(hasChanges({ ...untouched, title: 'x' }, untouched)).toBe(true)
    expect(hasChanges({ ...untouched, moods: ['happy'] }, untouched)).toBe(true)
    expect(hasChanges({ ...untouched, date: '2019' }, untouched)).toBe(true)
  })

  it('counts a photo, even one still being prepared', () => {
    expect(hasChanges({ ...untouched, photos: [preparing('a')] }, untouched)).toBe(true)
    expect(hasChanges({ ...untouched, photos: [ready('a')] }, untouched)).toBe(true)
  })

  it('compares with a prefilled slip, not a blank one', () => {
    const prefilled = { ...untouched, title: 'Ramen' }
    expect(hasChanges(prefilled, prefilled)).toBe(false)
    expect(hasChanges({ ...prefilled, note: 'so good' }, prefilled)).toBe(true)
  })
})

describe('withPrecision', () => {
  it('trims to a coarser precision', () => {
    expect(withPrecision('2019-03-05', 'month', TODAY)).toBe('2019-03')
    expect(withPrecision('2019-03-05', 'year', TODAY)).toBe('2019')
    expect(withPrecision('2019-03', 'year', TODAY)).toBe('2019')
  })

  it('goes finer to today when today is inside the date, else to the first', () => {
    expect(withPrecision('2026-11', 'day', TODAY)).toBe('2026-11-29')
    expect(withPrecision('2026', 'day', TODAY)).toBe('2026-11-29')
    expect(withPrecision('2019-03', 'day', TODAY)).toBe('2019-03-01')
    expect(withPrecision('2019', 'month', TODAY)).toBe('2019-01')
  })

  it('leaves the same precision alone', () => {
    expect(withPrecision('2019-03-05', 'day', TODAY)).toBe('2019-03-05')
  })
})

describe('feltMoods', () => {
  it('reads each chosen mood once', () => {
    const valences: Record<string, number> = { happy: 4, sad: -3 }
    expect(feltMoods(['happy', 'happy', ' sad '], (name) => valences[name] ?? null)).toEqual([
      { valence: 4 },
      { valence: -3 },
    ])
  })
})

describe('momentToDraft', () => {
  const moment = {
    id: 'm1',
    title: 'Ramen with Sam',
    date: '2026-11',
    moods: [
      { name: 'happy', valence: 4 },
      { name: 'wistful', valence: null },
    ],
    note: 'Slurp.',
    photos: [
      { id: 'p1', caption: 'Bowl', url: '/api/attachments/p1' },
      { caption: 'No picture to show' },
    ],
    highlight: true,
    people: ['Sam'],
    place: 'Kinton',
    tags: ['food'],
  }

  it('fills the slip with the mochi, and its photos as saved ones', () => {
    expect(momentToDraft(moment)).toEqual({
      title: 'Ramen with Sam',
      date: '2026-11',
      moods: ['happy', 'wistful'],
      people: ['Sam'],
      place: 'Kinton',
      tags: ['food'],
      note: 'Slurp.',
      photos: [{ status: 'saved', id: 'p1', caption: 'Bowl', url: '/api/attachments/p1' }],
    })
  })

  it('gives a mochi with no place an empty one, and is not changed by the slip', () => {
    const draft = momentToDraft({ ...moment, place: null })
    expect(draft.place).toBe('')
    draft.people.push('Robin')
    expect(moment.people).toEqual(['Sam'])
  })

  it('is no change until something is edited', () => {
    expect(hasChanges(momentToDraft(moment), momentToDraft(moment))).toBe(false)
    const taken = { ...momentToDraft(moment), photos: [] }
    expect(hasChanges(taken, momentToDraft(moment))).toBe(true)
  })
})

describe('draftToMomentUpdate', () => {
  it('replaces every list and clears what is empty, without touching the highlight', () => {
    const update = draftToMomentUpdate({
      ...blankDraft(TODAY),
      title: ' Ramen ',
      date: '2026-11',
      people: [],
      moods: [' happy ', 'happy'],
      tags: [],
      place: '  ',
      note: '   ',
    })
    expect(update).toEqual({
      title: 'Ramen',
      date: '2026-11',
      note: '',
      place: null,
      people: [],
      moods: ['happy'],
      tags: [],
    })
    expect('highlight' in update).toBe(false)
  })

  it('sends the place by its trimmed name, and leaves the photos out', () => {
    const update = draftToMomentUpdate({
      ...blankDraft(TODAY),
      title: 'x',
      place: ' Kinton ',
      photos: [saved('p1'), ready('p2')],
    })
    expect(update.place).toBe('Kinton')
    expect('photos' in update).toBe(false)
  })
})

describe('saved photos', () => {
  it('are neither uploaded nor a problem, and savedPhotos finds them', () => {
    const draft = { ...blankDraft(TODAY), title: 'x', photos: [saved('p1'), ready('p2')] }
    expect(readyPhotos(draft).map((photo) => photo.id)).toEqual(['p2'])
    expect(savedPhotos(draft).map((photo) => photo.id)).toEqual(['p1'])
    expect(problemsWith(draft, TODAY)).toEqual([])
  })

  it('show in the demo moment with their id and picture', () => {
    const moment = draftToDemoMoment(
      { ...blankDraft(TODAY), title: 'x', photos: [saved('p1'), ready('p2')] },
      { id: 'd', valenceOf: () => null },
    )
    expect(moment.photos).toEqual([
      { id: 'p1', caption: 'p1 caption', url: '/api/attachments/p1' },
      { caption: '', url: 'blob:p2' },
    ])
  })
})
