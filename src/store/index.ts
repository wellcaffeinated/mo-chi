import { createAttachmentStore } from './attachments.ts'
import { createMomentStore } from './moments.ts'
import { createMoodStore } from './moods.ts'
import { createPeopleStore } from './people.ts'
import { createPlaceStore } from './places.ts'
import { createTagStore } from './tags.ts'

/** Every store over one database, plus `batch` for statements that must commit together. */
export function createStore(db: D1Database) {
  return {
    moments: createMomentStore(db),
    places: createPlaceStore(db),
    people: createPeopleStore(db),
    moods: createMoodStore(db),
    tags: createTagStore(db),
    attachments: createAttachmentStore(db),
    batch: (statements: D1PreparedStatement[]) => db.batch(statements),
  }
}

export type Store = ReturnType<typeof createStore>
