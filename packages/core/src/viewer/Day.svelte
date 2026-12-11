<script lang="ts">
  import type {IWeek} from '../menu/week.ts'
  import {shortDate, weekday} from './format.ts'
  import Meal from './Meal.svelte'
  let {day, weekStart, today, first, hideEmpty, slots}: {
    day: IWeek['days'][number], weekStart: string, today: string, first: boolean, hideEmpty: boolean, slots?: IWeek['subscribedSlots']
  } = $props()
  const mealSlots = ['Lunch', 'Dinner'] as const
  const date = $derived(new Date(day.date))
</script>

<section
  class="scroll-mt-(--sticky-week-height) border-b border-line pt-[26px] pb-[30px]
    last:min-h-[calc(100dvh-var(--header-height)-var(--sticky-week-height))] last:border-b-0
    compact:pt-[23px] compact:pb-[26px]" id="day-{day.date}" aria-labelledby="label-{day.date}">
  <div class="mb-[15px] flex flex-wrap items-baseline gap-[11px] compact:mb-3">
    <h2 class="text-[clamp(25px,2.7vw,32px)] leading-[1.1] font-[650] tracking-tight" id="label-{day.date}">{weekday.format(date)}</h2>
    <time class="text-[14px] text-muted" datetime={day.date}>{shortDate.format(date)}</time>
    {#if today === day.date}<span class="rounded-xl bg-[rgb(219_229_202)] px-2 py-px text-[12px] text-[rgb(45_73_48)]">Today</span>{/if}
  </div>
  <div class="grid grid-cols-2 gap-[21px] compact:gap-3 phone:grid-cols-1 phone:gap-2">
    {#each mealSlots as slot (slot)}
      {@const meals = day.meals.filter(meal => meal.slot === slot && (!hideEmpty || meal.dish))}
      {#each meals as meal}
        <Meal {meal} {weekStart} eager={first}/>
      {:else}
        {#if !hideEmpty && (!slots || slots.includes(slot))}
          <article class="meal-frame"><div class="meal-padding">
            <span class="meta-label">{slot}</span><p class="mt-[7px] text-[15px] text-muted">No meal listed</p>
          </div></article>
        {/if}
      {/each}
    {/each}
  </div>
</section>
