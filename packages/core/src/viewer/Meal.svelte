<script lang="ts">
  import {mealPhotoPath} from '../menu/photo.ts'
  import type {IWeek} from '../menu/week.ts'
  let {meal, eager, weekStart}: {weekStart: string, meal: IWeek['days'][number]['meals'][number], eager: boolean} = $props()
  const labels = {planned: 'Regular plan', scheduled: 'Scheduled', packed: 'Packed', cancelled: 'Cancelled', paused: 'Paused', delivered: 'Delivered'}
  const parts = $derived(/^(.+?)\s+(?:served\s+)?with\s+(.+)$/is.exec(meal.dish ?? ''))
  const status = $derived(meal.status ?? 'planned')
  const photo = $derived(mealPhotoPath(weekStart, meal.image))
</script>

<article class="meal" class:no-photo={!photo}>
  {#if photo}
    <div class="photo"><img src={photo} alt="" width="720" height="420" loading={eager ? 'eager' : 'lazy'} decoding="async" referrerpolicy="no-referrer"></div>
  {/if}
  <div class="meal-copy">
    <div class="meal-meta">
      <span class="slot" class:dinner={meal.slot === 'Dinner'}>{meal.slot}</span>
      <span class="status {status}">{labels[status]}{meal.statusSource === 'owner' ? ' · Owner reported' : ''}</span>
    </div>
    {#if meal.dish}<h3>{parts?.[1] ?? meal.dish}</h3>{/if}
    {#if parts}<p class="subtitle">With {parts[2]}</p>{/if}
    {#if !photo}<p class="absent-photo">Photo unavailable</p>{/if}
  </div>
</article>
