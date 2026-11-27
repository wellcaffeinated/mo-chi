<script lang="ts">
  import type { MomentView } from '../lib/api.ts'
  import { photoUrl } from '../lib/api.ts'
  import Avatar from './avatar.svelte'
  import Chip from './chip.svelte'

  let { moment }: { moment: MomentView } = $props()

  const firstPhoto = $derived(moment.photos[0])
  const placeLine = $derived(moment.places.map((place) => place.name).join(' · '))
</script>

<a class="card" data-testid="moment-card" href="/moments/{moment.id}">
  <h3>{moment.title}{#if moment.highlight}<span class="star" aria-label="highlight"> ★</span>{/if}</h3>
  {#if placeLine}<p class="place">{placeLine}</p>{/if}
  {#if moment.people.length}
    <div class="people">
      {#each moment.people.slice(0, 5) as person (person.id)}
        <Avatar tag={person} size={26} />
      {/each}
      <span class="names">{moment.people.map((person) => person.name).join(', ')}</span>
    </div>
  {/if}
  {#if firstPhoto}
    <img src={photoUrl(firstPhoto.id)} alt={firstPhoto.caption} loading="lazy" />
  {/if}
  {#if moment.themes.length}
    <div class="themes">
      {#each moment.themes as theme (theme.id)}
        <Chip>#{theme.name}</Chip>
      {/each}
    </div>
  {/if}
</a>

<style>
  .card {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-4);
    border-radius: var(--radius-card);
    background: var(--color-surface);
    box-shadow: var(--shadow-soft);
    text-decoration: none;
    min-width: 0;
  }
  h3 {
    font-size: 17px;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .star {
    color: var(--color-sakura-deep);
  }
  .place {
    margin: 0;
    color: var(--color-ink-soft);
    font-size: 14px;
  }
  .people {
    display: flex;
    align-items: center;
    min-width: 0;
  }
  .people :global(.avatar + .avatar) {
    margin-left: -8px;
  }
  .names {
    margin-left: var(--space-2);
    color: var(--color-ink-soft);
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  img {
    width: 100%;
    aspect-ratio: 4 / 3;
    object-fit: cover;
    border-radius: var(--radius-photo);
    background: var(--color-kinako);
  }
  .themes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
</style>
