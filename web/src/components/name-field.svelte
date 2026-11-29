<script lang="ts">
  // Names of one kind for the edit screen: the shared names field (components/form), fed the
  // names the API already knows. With `single`, a new choice replaces the old one (a moment
  // has one place).
  import { untrack } from 'svelte'
  import type { ApiClient, NamedKind } from '../lib/api.ts'
  import NamesField from './form/names-field.svelte'

  let {
    label,
    kind,
    api,
    values = $bindable(),
    single = false,
  }: { label: string; kind: NamedKind; api: ApiClient; values: string[]; single?: boolean } =
    $props()

  let known = $state<string[]>([])

  $effect(() => {
    untrack(() => {
      api.nameOptions(kind).then((options) => {
        known = options.map((option) => option.name)
      })
    })
  })
</script>

<NamesField id={`names-${kind}`} {label} {known} {single} bind:values />
