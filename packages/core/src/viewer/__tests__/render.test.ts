import {expect, test} from 'bun:test'
import {parseWeek} from '../../menu/week.ts'
import {weekDates} from '../../menu/calendar.ts'
import {menuPage} from '@kenko-menu/core/viewer'

test('labels the last menu at the Sunday publication cutoff and escapes meal names', () => {
  const before = new Date('2026-12-13T15:29:59Z')
  const after = new Date('2026-12-13T15:30:00Z')
  const monday = '2026-12-07'
  const week = parseWeek({
    weekStart: monday, updatedAt: before.toISOString(),
    days: weekDates(monday).map(date => ({date, meals: [{slot: 'Lunch', dish: 'A < B & C'}]})),
  })

  expect(menuPage(week, before, new URL('https://menu.example'))).not.toContain('last menu')
  expect(menuPage(week, after, new URL('https://menu.example'))).toContain('Next week’s menu is unavailable. The last menu')
  expect(menuPage(week, after, new URL('https://menu.example'))).toContain('A &lt; B &amp; C')
  expect(menuPage(week, after, new URL('https://menu.example'))).toContain('No meal listed')
  expect(menuPage(null, after, new URL('https://menu.example'))).toContain('Next week’s menu is unavailable.')
  expect(menuPage(null, after, new URL('https://menu.example'))).toMatch(/14\s*–\s*19 December 2026/)
  const next = {...week!, weekStart: '2026-12-14', days: weekDates('2026-12-14').map(date => ({date, meals: []}))}
  expect(menuPage(next, after, new URL('https://menu.example'))).toContain('upcoming menu')
  expect(menuPage(next, new Date('2026-12-13T18:30:00Z'), new URL('https://menu.example'))).not.toContain('upcoming menu')
})

test('shows actual meal statuses without cancellation guidance', () => {
  const date = '2026-12-14'
  const week = parseWeek({
    weekStart: date, accountStatus: 'paused', updatedAt: '2026-12-13T10:00:00Z', statusCheckedAt: '2026-12-13T10:30:00Z',
    days: weekDates(date).map(day => ({date: day, meals: day === date ? [
      {slot: 'Lunch', dish: 'Lunch', image: 'https://i.postimg.cc/abc/example.jpg', status: 'cancelled'},
      {slot: 'Dinner', dish: 'Dinner'},
    ] : []})),
  })
  const before = menuPage(week, new Date('2026-12-13T12:29:59Z'), new URL('https://menu.example'))
  expect(before).not.toMatch(/cancellation|cancel in kenko/i)
  expect(before).toContain('Cancelled</span>')
  expect(before).toContain('Regular plan</span>')
  expect(before).not.toContain('Delivered</span>')
  expect(before).toContain('Menu updated <time datetime="2026-12-13T10:00:00.000Z">')
  expect(before).toContain('Account checked <time datetime="2026-12-13T10:30:00.000Z">')
  expect(before).toContain('Subscription paused.')
  expect(menuPage(week, new Date('2026-12-23T00:00:00Z'), new URL('https://menu.example'), {archived: true})).not.toContain('Subscription paused.')
  expect(before).toContain('src="https://i.postimg.cc/abc/example.jpg"')
  expect(before).toContain('Photo unavailable')
})

test('links only to valid dated history and shows only named meals on archive pages', () => {
  const now = new Date('2026-12-14T10:00:00Z')
  const keys = ['2026-12-14', '2026-12-07', '2026-12-14', '../private']
  const history = menuPage(null, now, new URL('https://menu.example'), {history: true, weeks: keys})
  expect(history).toContain('href="/history/2026-12-07"')
  expect(history.indexOf('/history/2026-12-14')).toBeLessThan(history.indexOf('/history/2026-12-07'))
  expect(history).not.toContain('../private')
  expect(history).toContain('2 saved weeks')
  expect(history).toContain('id="archive-2026"')
  const week = parseWeek({weekStart: keys[1], updatedAt: now.toISOString(), days: weekDates(keys[1]).map(date => ({date, meals: []}))})
  if (!week) throw new Error('Expected a valid test snapshot')
  week.days[5].meals.push({slot: 'Lunch', dish: null, status: 'packed'})
  week.days[2].meals.push({slot: 'Dinner', dish: 'Curry <b> Served with rice & peas With herbs', status: 'delivered'})
  const archived = menuPage(week, now, new URL('https://menu.example'), {archived: true})
  expect(archived).toMatch(/<h3>Curry &lt;b(?:>|&gt;)<\/h3>/)
  expect(archived).toContain('<p class="subtitle">With rice &amp; peas With herbs</p>')
  expect(archived).toContain('Delivered</span>')
  expect(archived).not.toMatch(/Dish not recorded|Packed<|No order recorded/)
  expect(archived).not.toContain('#day-' + week.days[5].date)
  expect(archived).toContain('#day-' + week.days[2].date)
  expect(archived).toContain('property="og:title"')
  expect(archived).not.toContain('noindex')
  expect(archived).not.toContain('last menu')
})

test('share cards use the deployment origin and the requested archive URL', () => {
  const url = new URL('https://meals.example/history/2026-12-07?from=chat')
  const page = menuPage(null, new Date('2026-12-07T06:00Z'), url, {archived: true})
  expect(page).toContain('property="og:image" content="https://meals.example/meal-journal.png"')
  expect(page).toContain('property="og:url" content="https://meals.example/history/2026-12-07"')
  expect(page).toContain('name="twitter:card" content="summary_large_image"')
})
