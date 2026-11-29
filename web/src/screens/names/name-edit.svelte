<script lang="ts">
  // STUB: editing one name at /names/:kind/:key (a slug, or a tag's text). Being built by a
  // worker.
  import type { ScreenProps } from '../../lib/screens.ts'

  let { params }: ScreenProps = $props()
</script>

<main><p>Editing {params.key} comes here.</p></main>
