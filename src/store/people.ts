import type { Person } from '../model.ts'
import { createLinkedStore } from './linked.ts'
import { type PersonRow, personFromRow } from './rows.ts'

export function createPeopleStore(db: D1Database) {
  return createLinkedStore(db, {
    table: 'people',
    linkTable: 'moment_people',
    linkColumn: 'person_id',
    columns: ['id', 'name', 'slug', 'description', 'emoji', 'created_at'],
    fromRow: personFromRow,
    toRow: personToRow,
  })
}

export type PeopleStore = ReturnType<typeof createPeopleStore>

function personToRow(person: Person): PersonRow & { [column: string]: string | null } {
  return {
    id: person.id,
    name: person.name,
    slug: person.slug,
    description: person.description,
    emoji: person.emoji,
    created_at: person.createdAt,
  }
}
