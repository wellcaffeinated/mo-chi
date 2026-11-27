// README.md at the root of an export: says what the folder is and which format it uses.
import { InputError } from '../errors.ts'

export const EXPORT_FORMAT_VERSION = 1

const FORMAT_VERSION_LINE = /^Format version: (\d+)$/m

export interface ExportCounts {
  moments: number
  tags: number
  photos: number
}

export function renderExportReadme(options: { exportedOn: string; counts: ExportCounts }): string {
  const { exportedOn, counts } = options
  return [
    '# mo-chi export',
    '',
    `Format version: ${EXPORT_FORMAT_VERSION}`,
    '',
    `Exported on ${exportedOn}: ${counts.moments} moments, ${counts.tags} tags, ${counts.photos} photos.`,
    '',
    '- `moments/` has one markdown file per moment. The front matter holds every field and the',
    '  note is the body.',
    '- `photos/` has the photo files, named by attachment id. Each moment lists its photos.',
    '- `tags.yaml` has every person, place and theme with its description, emoji and coordinates.',
    '',
    'Importing this folder (zipped) into an empty mo-chi brings back every moment, tag and photo',
    'exactly as it was, ids and timestamps included.',
    '',
  ].join('\n')
}

export function readFormatVersion(readme: string): number {
  const match = FORMAT_VERSION_LINE.exec(readme)
  if (!match) throw new InputError('README.md has no "Format version:" line.')
  return Number(match[1])
}
