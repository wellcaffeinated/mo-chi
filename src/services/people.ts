import type { PersonUpdateInput } from '../contracts.ts'
import type { RuntimeDeps } from '../deps.ts'
import type { Person } from '../model.ts'
import { definedOnly } from '../objects.ts'
import type { Store } from '../store/index.ts'
import { assertDescription, createNamedService } from './names.ts'

export function createPeopleService(deps: { store: Store; runtime: RuntimeDeps }) {
  const { store, runtime } = deps
  return createNamedService<Person, PersonUpdateInput>({
    kind: 'person',
    store: store.people,
    batch: store.batch,
    newItem: ({ name, slug }) => ({
      id: runtime.ids('p'),
      name,
      slug,
      description: '',
      emoji: null,
      createdAt: runtime.clock.now(),
    }),
    applyDetails: (person, input) => ({
      ...person,
      ...definedOnly({
        description:
          input.description === undefined ? undefined : assertDescription(input.description),
        emoji: input.emoji,
      }),
    }),
  })
}

export type PeopleService = ReturnType<typeof createPeopleService>
