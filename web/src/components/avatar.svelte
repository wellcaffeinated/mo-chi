<script lang="ts">
  // A person's (or place's) emoji, or the initials of their name.
  let { named, size = 28 }: { named: { name: string; emoji: string | null }; size?: number } =
    $props()

  const initials = $derived(
    named.name
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word.charAt(0).toUpperCase())
      .join(''),
  )
</script>

<span class="avatar" style:width="{size}px" style:height="{size}px" style:font-size="{size * 0.42}px" title={named.name}>
  {#if named.emoji}<span class="emoji">{named.emoji}</span>{:else}{initials}{/if}
</span>

<style>
  .avatar {
    display: inline-grid;
    place-items: center;
    border-radius: 50%;
    background: var(--ivory-light);
    border: 2px solid var(--sign-paper);
    color: var(--ivory-ink);
    font-weight: 700;
    flex: none;
  }
</style>
