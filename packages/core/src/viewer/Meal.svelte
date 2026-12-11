<script lang="ts">
  import {mealPhotoPath} from '../menu/photo.ts'
  import type {IWeek} from '../menu/week.ts'
  let {meal, eager, weekStart}: {weekStart: string, meal: IWeek['days'][number]['meals'][number], eager: boolean} = $props()
  const labels = {planned: 'Regular plan', scheduled: 'Scheduled', packed: 'Packed', cancelled: 'Cancelled', paused: 'Paused', delivered: 'Delivered'}
  const confirmed = 'bg-[rgb(227_236_218)] text-[rgb(42_73_48)]'
  const statusStyle = {
    planned: '', scheduled: confirmed, packed: confirmed, delivered: confirmed,
    cancelled: 'bg-[rgb(249_229_217)] text-[rgb(128_53_28)]',
    paused: 'bg-[rgb(248_237_203)] text-[rgb(104_77_24)]',
  }
  const parts = $derived(/^(.+?)\s+(?:served\s+)?with\s+(.+)$/is.exec(meal.dish ?? ''))
  const status = $derived(meal.status ?? 'planned')
  const photo = $derived(mealPhotoPath(weekStart, meal.image))
</script>

<article class={['meal-frame bg-surface', photo && 'phone:grid phone:grid-cols-[clamp(76px,24vw,106px)_minmax(0,1fr)] phone:items-center phone:gap-3 phone:p-[9px]']}>
  {#if photo}
    <div
      class="relative aspect-[2.17] overflow-hidden bg-[rgb(232_233_219)] compact:aspect-[1.45]
        phone:aspect-square phone:w-full phone:rounded-lg"><img class="absolute inset-0 size-full object-cover" src={photo} alt="" width="720" height="420" loading={eager ? 'eager' : 'lazy'} decoding="async" referrerpolicy="no-referrer"></div>
  {/if}
  <div class={['meal-padding', photo && 'phone:py-[3px] phone:pr-[3px] phone:pl-0']}>
    <div
      class="mb-[9px] flex flex-wrap items-center justify-between gap-1.5 compact:mb-1.5 phone:gap-x-2
        phone:gap-y-1">
      <span class={['meta-label inline-flex items-center gap-1.5 before:size-[7px] before:rounded-full', meal.slot === 'Dinner' ? 'before:bg-[rgb(83_103_145)]' : 'before:bg-[rgb(195_111_40)]']}>{meal.slot}</span>
      <span class={['inline-block text-[12px]', status === 'planned' ? 'text-muted' : 'rounded-full px-[9px] py-0.5', statusStyle[status]]}>{labels[status]}{meal.statusSource === 'owner' ? ' · Owner reported' : ''}</span>
    </div>
    {#if meal.dish}
      <div class="flex items-start justify-between gap-2">
        <h3 class="min-w-0 text-[clamp(20px,2.2vw,27px)] leading-[1.18] font-semibold tracking-[-.012em] wrap-anywhere phone:text-[20px]">
          {parts?.[1] ?? meal.dish}
        </h3>
        <button hidden type="button" data-copy-meal={meal.dish} title="Copy full meal name"
          aria-label={'Copy meal name: ' + meal.dish}
          class="min-h-7 min-w-12 shrink-0 cursor-pointer rounded-md border border-line px-1.5 text-xs font-medium text-muted
            hover:bg-forest/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest">Copy</button>
      </div>
    {/if}
    {#if parts}<p class="mt-[5px] text-[15px] text-muted phone:text-[14px]">With {parts[2]}</p>{/if}
    {#if !photo}<p class="mt-3 text-[12px] text-muted">Photo unavailable</p>{/if}
  </div>
  {#if meal.dish}
    <div class={['col-span-full mx-[18px] border-t border-line pt-2.5 pb-[14px]', photo && 'phone:mx-0.5 phone:pt-2 phone:pb-0.5']}>
      {#if meal.nutrition}
        {@const n = meal.nutrition}
        <p class="text-[12px] text-muted">{n.basis === 'standardBox' ? 'Per standard box' : 'Per serving'}{n.servingG ? ' · ' + n.servingG + ' g' : ''}{n.needsReview ? ' · Needs review' : ''}</p>
        <p class="mt-1 flex flex-wrap gap-x-3 gap-y-[3px] text-[13px] tabular-nums"><strong>{n.kcal} kcal</strong><span>Protein {n.proteinG} g</span><span>Carbs {n.carbsG} g</span><span>Fat {n.fatG} g</span>{#if n.fibreG !== undefined}<span>Fibre {n.fibreG} g</span>{/if}</p>
      {:else}
        <p class="text-[12px] text-muted">Serving nutrition unavailable</p>
      {/if}
    </div>
  {/if}
</article>
