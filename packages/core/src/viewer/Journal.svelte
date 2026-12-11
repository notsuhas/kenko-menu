<script lang="ts">
  import type {IWeek} from '../menu/week.ts'
  import {calendar} from '../menu/calendar.ts'
  import {shortDay, timeLabel, weekday, weekRange} from './format.ts'
  import Day from './Day.svelte'

  interface IJournal {
    week: IWeek | null
    url: URL
    now: Date
    weeks?: string[]
    history?: boolean
    archived?: boolean
  }

  let {week, url, now, weeks = [], history = false, archived = false}: IJournal = $props()
  const dates = $derived(calendar(now))
  const days = $derived(week?.days.filter(day => archived
    ? day.meals.some(meal => meal.dish)
    : week.accountStatus !== 'paused' || day.meals.length > 0) ?? [])
  const title = $derived(history ? 'Menu history' : archived && week?.weekStart !== dates.expectedWeekStart ? 'Archived menu' : 'Weekly menu')
  const archiveStarts = $derived([...new Set(weeks.filter(start =>
    /^\d{4}-\d{2}-\d{2}$/.test(start) && new Date(start).getUTCDay() === 1 &&
    new Date(start).toISOString().slice(0, 10) === start))].sort().reverse())
  const archiveYears = $derived([...Map.groupBy(archiveStarts, start => start.slice(0, 4))])
  const pageUrl = $derived(new URL(url.pathname, url.origin).href)
  const preview = $derived(new URL('/meal-journal.png', url.origin).href)
  const shareTitle = $derived(week ? title + ' · ' + weekRange(week.weekStart) : title + ' · Meal journal')
  const description = $derived(history ? 'Browse saved Kenko menus by week.' : 'Six days of Kenko meals, with dish names and photos.')
  const notice = $derived.by(() => {
    const expected = dates.expectedWeekStart > dates.monday ? 'Next week’s' : 'This week’s'
    if (!week) return archived ? 'This saved menu is unavailable.' : expected + ' menu is unavailable.'
    if (!archived && week.weekStart < dates.expectedWeekStart) return expected + ' menu is unavailable. The last menu is shown below.'
    if (!archived && week.weekStart > dates.monday) return 'This is an upcoming menu.'
    return ''
  })
</script>

<svelte:head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta name="theme-color" content="rgb(250,248,241)">
  <meta name="description" content={description}>
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Meal journal">
  <meta property="og:title" content={shareTitle}>
  <meta property="og:description" content={description}>
  <link rel="canonical" href={pageUrl}>
  <meta property="og:url" content={pageUrl}>
  <meta property="og:image" content={preview}>
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Meal journal’s bowl and leaf emblem">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content={preview}>
  <meta name="twitter:image:alt" content="Meal journal’s bowl and leaf emblem">
  {#if !history && days.length}
    <script type="module" src="/day-navigation.js"></script>
    <script type="module" src="/copy-meal.js?v=2"></script>
  {/if}
  <title>{title} · Meal journal</title>
  <link rel="icon" href="/favicon.ico" sizes="32x32">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" sizes="any">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="stylesheet" href="/menu.css?v=journal-14">
</svelte:head>

<a class="fixed -top-24 left-2.5 z-5 bg-surface p-3 focus:top-2.5" href="#main">Skip to menu</a>
<div class="mx-auto flex min-h-svh w-[min(calc(100%-96px),1100px)] flex-col compact:w-[calc(100%-36px)]">
  <header
    class="sticky top-0 z-2 flex min-h-(--header-height) items-center justify-between gap-4 border-b
      border-line bg-paper compact:gap-2">
    <a
      class="inline-flex items-center gap-2.5 text-[25px] leading-none font-semibold compact:gap-[7px]
        compact:text-[21px] narrow:gap-[5px] narrow:text-[18px] narrow:whitespace-nowrap" href="/"><img class="rounded-lg compact:size-[30px] narrow:size-[26px]" src="/favicon.svg" width="37" height="37" alt="">Meal journal</a>
    <nav class="flex items-center gap-[3px] rounded-full border border-line p-[3px] narrow:gap-px narrow:p-0.5" aria-label="Main">
      <a class="mast-link" href="/" aria-current={history || archived ? undefined : 'page'}>This week</a>
      <a class="mast-link" href="/history" aria-current={history || archived ? 'page' : undefined}>History</a>
    </nav>
  </header>
  <div class="sr-only" role="status" data-copy-status></div>
  <main id="main" class="flex-1 [--sticky-week-height:calc(var(--week-intro-height)+var(--day-nav-height))]">
    <header class={!history && days.length ? 'week-header sticky top-(--header-height) z-1 bg-paper' : undefined}>
      <div
        class="flex min-h-(--week-intro-height) items-center justify-between gap-5 py-3 compact:grid
          compact:grid-rows-[auto_1.2em] compact:content-center compact:gap-[5px] short:gap-0 short:py-1">
        <div><p class="meta-label mb-1.5 short:mb-0">Kenko meals</p><h1
          class="text-[clamp(43px,5.5vw,64px)] leading-[1.04] font-[650] tracking-[-.04em]
            compact:text-[clamp(40px,8vw,56px)] short:text-[26px]">{title}</h1></div>
        {#if !history && (week || !archived)}
          <p class="week-range">{weekRange(week?.weekStart ?? dates.expectedWeekStart)}</p>
        {:else if history && archiveStarts.length}
          <p class="week-range">{archiveStarts.length} saved {archiveStarts.length === 1 ? 'week' : 'weeks'}</p>
        {/if}
      </div>
      {#if !history && days.length}
        <nav
          class="day-nav grid min-h-(--day-nav-height) auto-cols-fr grid-flow-col gap-1 rounded-xl border border-line
            bg-[rgb(242_242_231)] p-1" aria-label="Jump to day">
          {#each days as day (day.date)}
            {@const date = new Date(day.date)}
            <a
              class="flex items-center justify-center gap-2 rounded-lg px-[3px] py-[5px] text-[13px] font-[550]
                text-muted hover:bg-forest/8 aria-[current=location]:bg-forest aria-[current=location]:text-surface
                focus-visible:-outline-offset-3 compact:flex-col compact:gap-0.5 compact:py-1 compact:text-[11px]
                short:flex-row" href="#day-{day.date}" aria-label="Jump to {weekday.format(date)}, {date.getUTCDate()}" aria-current={day === days[0] ? 'location' : undefined}>
              <span>{shortDay.format(date)}</span><b class="text-[22px] leading-none font-semibold tabular-nums compact:text-xl compact:leading-none">{date.getUTCDate()}</b>
            </a>
          {/each}
        </nav>
      {/if}
    </header>
    {#if history}
      {#if archiveStarts.length}
        {#each archiveYears as [year, starts] (year)}
          <section
            class="grid grid-cols-[minmax(85px,1fr)_4fr] items-start gap-5 border-t border-line py-6 phone:grid-cols-1
              phone:gap-1 phone:py-[14px]" aria-labelledby="archive-{year}">
            <h2
              class="pt-3 text-xl leading-[1.1] font-[650] tracking-tight text-muted tabular-nums phone:py-1
                phone:text-base" id="archive-{year}">{year}</h2>
            <ul class="divide-y divide-line">
              {#each starts as start (start)}
                <li><a
                  class="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-[clamp(21px,3vw,32px)]
                    leading-[1.15] font-[550] hover:bg-forest/4 phone:pr-[5px] phone:pl-0" href="/history/{start}"><span>{weekRange(start, false)}</span><span class="grid size-9 flex-none place-items-center rounded-full bg-[rgb(231_235_221)] text-[22px] leading-none font-normal text-forest" aria-hidden="true">→</span></a></li>
              {/each}
            </ul>
          </section>
        {/each}
      {:else}
        <p class="notice">No saved weeks yet.</p>
      {/if}
    {:else}
      {#if notice}<p class="notice">{notice}</p>{/if}
      {#if week?.accountStatus === 'paused' && !archived && week.weekStart >= dates.monday}
        <p class="notice">Subscription paused.</p>
      {/if}
      {#each days as day, index (day.date)}
        <Day {day} weekStart={week?.weekStart ?? dates.expectedWeekStart} today={dates.today} first={index === 0} hideEmpty={archived || week?.accountStatus === 'paused'} slots={week?.subscribedSlots}/>
      {/each}
    {/if}
  </main>
  <footer
    class="flex flex-wrap items-start justify-between gap-x-5 gap-y-2 border-t border-line pt-5 pb-7
      text-[12px] text-muted">
    {#if week}
      <div>
        <p>Menu updated <time datetime={new Date(week.updatedAt).toISOString()}>{timeLabel(week.updatedAt)}</time></p>
        {#if week.statusCheckedAt}
          <p>Account checked <time datetime={new Date(week.statusCheckedAt).toISOString()}>{timeLabel(week.statusCheckedAt)}</time></p>
        {/if}
      </div>
    {/if}
    <a class="underline" href="https://github.com/notsuhas/kenko-menu">Source on GitHub</a>
  </footer>
</div>
