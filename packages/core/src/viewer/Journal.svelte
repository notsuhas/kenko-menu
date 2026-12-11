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
  {#if !history && days.length}<script type="module" src="/day-navigation.js"></script>{/if}
  <title>{title} · Meal journal</title>
  <link rel="icon" href="/favicon.ico" sizes="32x32">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" sizes="any">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="stylesheet" href="/menu.css?v=journal-11">
</svelte:head>

<a class="skip" href="#main">Skip to menu</a>
<div class="shell">
  <header class="mast">
    <a class="brand" href="/"><img src="/favicon.svg" width="37" height="37" alt="">Meal journal</a>
    <nav aria-label="Main">
      <a href="/" aria-current={history || archived ? undefined : 'page'}>This week</a>
      <a href="/history" aria-current={history || archived ? 'page' : undefined}>History</a>
    </nav>
  </header>
  <main id="main">
    <header class:week-header={!history && days.length > 0}>
      <div class="intro">
        <div><p class="eyebrow">Kenko meals</p><h1>{title}</h1></div>
        {#if !history && (week || !archived)}
          <p class="week-range">{weekRange(week?.weekStart ?? dates.expectedWeekStart)}</p>
        {:else if history && archiveStarts.length}
          <p class="week-range">{archiveStarts.length} saved {archiveStarts.length === 1 ? 'week' : 'weeks'}</p>
        {/if}
      </div>
      {#if !history && days.length}
        <nav class="day-nav" aria-label="Jump to day">
          {#each days as day (day.date)}
            {@const date = new Date(day.date)}
            <a href="#day-{day.date}" aria-label="Jump to {weekday.format(date)}, {date.getUTCDate()}" aria-current={day === days[0] ? 'location' : undefined}>
              <span>{shortDay.format(date)}</span><b>{date.getUTCDate()}</b>
            </a>
          {/each}
        </nav>
      {/if}
    </header>
    {#if history}
      {#if archiveStarts.length}
        {#each archiveYears as [year, starts] (year)}
          <section class="archive-group" aria-labelledby="archive-{year}">
            <h2 id="archive-{year}">{year}</h2>
            <ul class="history-list">
              {#each starts as start (start)}
                <li><a href="/history/{start}"><span>{weekRange(start, false)}</span><span class="arrow" aria-hidden="true">→</span></a></li>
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
  <footer>
    {#if week}
      <div>
        <p>Menu updated <time datetime={new Date(week.updatedAt).toISOString()}>{timeLabel(week.updatedAt)}</time></p>
        {#if week.statusCheckedAt}
          <p>Account checked <time datetime={new Date(week.statusCheckedAt).toISOString()}>{timeLabel(week.statusCheckedAt)}</time></p>
        {/if}
      </div>
    {/if}
    <a href="https://github.com/notsuhas/kenko-menu">Source on GitHub</a>
  </footer>
</div>
