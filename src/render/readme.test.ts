import { describe, expect, it } from 'vitest'
import { readFormatVersion, renderExportReadme } from './readme.ts'

describe('export README', () => {
  it('states the format version and the counts', () => {
    const readme = renderExportReadme({
      exportedOn: '2026-11-28',
      counts: { moments: 2, people: 4, places: 1, moods: 7, tags: 3, photos: 1 },
    })
    expect(readme).toContain(
      'Exported on 2026-11-28: 2 moments, 4 people, 1 places, 7 moods, 3 tags, 1 photos.',
    )
    expect(readFormatVersion(readme)).toBe(1)
  })

  it('refuses a README without a version', () => {
    expect(() => readFormatVersion('# hello')).toThrow(/Format version/)
  })
})
