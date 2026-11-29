<script lang="ts">
  // STUB: the list of one kind of name (people, places, tags or moods) at /names/:kind. Being
  // built by a worker; the route and the shop's menu already point here.
  import type { ScreenProps } from '../../lib/screens.ts'

  let { params }: ScreenProps = $props()
</script>

<main><p>The {params.kind} come here.</p></main>
