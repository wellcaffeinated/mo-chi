<script lang="ts">
  import type { ScreenProps } from '../lib/screens.ts'

  let { params }: ScreenProps = $props()
</script>

<main>
  <h1>tag-story</h1>
  <pre>{JSON.stringify(params)}</pre>
</main>
