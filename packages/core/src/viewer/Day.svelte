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

<section class="day" id="day-{day.date}" aria-labelledby="label-{day.date}">
  <div class="day-heading"><div>
    <h2 id="label-{day.date}">{weekday.format(date)}</h2>
    <time class="day-date" datetime={day.date}>{shortDate.format(date)}</time>
    {#if today === day.date}<span class="today">Today</span>{/if}
  </div></div>
  <div class="cards">
    {#each mealSlots as slot (slot)}
      {@const meals = day.meals.filter(meal => meal.slot === slot && (!hideEmpty || meal.dish))}
      {#each meals as meal}
        <Meal {meal} {weekStart} eager={first}/>
      {:else}
        {#if !hideEmpty && (!slots || slots.includes(slot))}
          <article class="meal no-photo empty-slot"><div class="meal-copy">
            <span class="slot">{slot}</span><p>No meal listed</p>
          </div></article>
        {/if}
      {/each}
    {/each}
  </div>
</section>
