<script lang="ts">
  import type { Tag } from '../../../src/model.ts'

  let { tag, size = 28 }: { tag: Pick<Tag, 'name' | 'emoji'>; size?: number } = $props()

  const initials = $derived(
    tag.name
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word.charAt(0).toUpperCase())
      .join(''),
  )
</script>

<span class="avatar" style:width="{size}px" style:height="{size}px" style:font-size="{size * 0.42}px" title={tag.name}>
  {tag.emoji ?? initials}
</span>

<style>
  .avatar {
    display: inline-grid;
    place-items: center;
    border-radius: 50%;
    background: var(--color-kinako);
    border: 2px solid var(--color-surface);
    font-weight: 700;
    flex: none;
  }
</style>
