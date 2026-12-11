import {calendar} from '../menu/calendar.ts'
import type {IWeek} from '../menu/week.ts'
import {daySection} from './meals.ts'
import {shortDay, timeLabel, weekday, weekRange} from './format.ts'

interface IOptions {
  weeks?: string[]
  history?: boolean
  archived?: boolean
}

function page(title: string, content: string, history: boolean, stamps = '') {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="referrer" content="no-referrer"><meta name="theme-color" content="rgb(250,248,241)">
    <meta name="description" content="A weekly journal of Kenko lunches and dinners.">
    <meta property="og:type" content="website"><meta property="og:site_name" content="Meal journal">
    <meta property="og:title" content="${title} · Meal journal"><meta property="og:description" content="A weekly journal of Kenko lunches and dinners.">
    <title>${title} · Meal journal</title>
    <link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/favicon.svg" type="image/svg+xml" sizes="any">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="stylesheet" href="/menu.css?v=journal-6">
    </head><body><a class="skip" href="#main">Skip to menu</a><div class="shell">
    <header class="mast"><a class="brand" href="/"><img src="/favicon.svg" width="37" height="37" alt="">Meal journal</a>
    <nav aria-label="Main"><a href="/" ${history ? '' : 'aria-current="page"'}>This week</a>
    <a href="/history" ${history ? 'aria-current="page"' : ''}>History</a></nav></header>
    <main id="main">${content}</main><footer>${stamps}<a href="https://github.com/notsuhas/kenko-menu">Source on GitHub</a></footer></div></body></html>`
}

function isMonday(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value)
  return date.getUTCDay() === 1 && date.toISOString().slice(0, 10) === value
}

function historyPage(weeks: string[]) {
  const keys = [...new Set(weeks.filter(isMonday))].sort().reverse()
  const list = keys.map(key => `<li><a href="/history/${key}"><span>${weekRange(key)}</span>
    <span class="arrow" aria-hidden="true">↗</span></a></li>`).join('')
  return page('Menu history', `<div class="intro"><div><p class="eyebrow">Kenko meals</p><h1>Menu history</h1></div></div>
    ${list ? '<ul class="history-list">' + list + '</ul>' : '<p class="notice">No saved weeks yet.</p>'}`, true)
}

export function menuPage(week: IWeek | null, now: Date, options: IOptions = {}) {
  if (options.history) return historyPage(options.weeks ?? [])
  const {today, monday, expectedWeekStart} = calendar(now)
  const days = week?.days.filter(day => options.archived ? day.meals.some(meal => meal.dish) : week.accountStatus !== 'paused' || day.meals.length > 0) ?? []
  const expected = expectedWeekStart > monday ? 'Next week’s' : 'This week’s'
  let notice = ''
  if (!week) notice = options.archived ? 'This saved menu is unavailable.' : expected + ' menu is unavailable.'
  else if (!options.archived && week.weekStart < expectedWeekStart) notice = expected + ' menu is unavailable. The last menu is shown below.'
  else if (!options.archived && week.weekStart > monday) notice = 'This is an upcoming menu.'

  const title = options.archived && week?.weekStart !== expectedWeekStart ? 'Archived menu' : 'Weekly menu'
  const nav = days.length ? `<nav class="day-nav" aria-label="Jump to day">${days.map(({date: key}) => {
    const date = new Date(key)
    return `<a href="#day-${key}" aria-label="Jump to ${weekday.format(date)}, ${date.getUTCDate()}"
      ${today === key ? 'aria-current="date"' : ''}><span>${shortDay.format(date)}</span><b>${date.getUTCDate()}</b></a>`
  }).join('')}</nav>` : ''
  const paused = week?.accountStatus === 'paused' && !options.archived && week.weekStart >= monday
    ? '<p class="notice">Subscription paused.</p>' : ''
  const stamps = week ? '<div><p>Menu updated ' + timeLabel(week.updatedAt) + '</p>'
    + (week.statusCheckedAt ? '<p>Account checked ' + timeLabel(week.statusCheckedAt) + '</p>' : '') + '</div>' : ''
  const intro = `<div class="intro"><div><p class="eyebrow">Kenko meals</p><h1>${title}</h1></div>
    ${week || !options.archived ? '<p class="week-range">' + weekRange(week?.weekStart ?? expectedWeekStart) + '</p>' : ''}</div>`
  const body = days.map((day, i) => daySection(day, today, i === 0, !!options.archived || week?.accountStatus === 'paused', week?.subscribedSlots)).join('')
  const heading = nav ? '<header class="week-header">' + intro + nav + '</header>' : intro
  return page(title, heading + (notice ? '<p class="notice">' + notice + '</p>' : '') + paused + body, !!options.archived, stamps)
}
