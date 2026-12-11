import {expect, test} from 'bun:test'
import {parseWeek} from '../../menu/week.ts'
import {weekDates} from '../../menu/calendar.ts'
import {menuPage} from '../render.ts'

test('labels the last menu at the Sunday publication cutoff and escapes meal names', () => {
  const before = new Date('2026-12-13T15:29:59Z')
  const after = new Date('2026-12-13T15:30:00Z')
  const monday = '2026-12-07'
  const week = parseWeek({
    weekStart: monday, updatedAt: before.toISOString(),
    days: weekDates(monday).map(date => ({date, meals: [{slot: 'Lunch', dish: 'A < B & C'}]})),
  })

  expect(menuPage(week, before)).not.toContain('last menu')
  expect(menuPage(week, after)).toContain('Next week’s menu is unavailable. The last menu')
  expect(menuPage(week, after)).toContain('A &lt; B &amp; C')
  expect(menuPage(week, after)).toContain('No meal listed')
  expect(menuPage(null, after)).toContain('Next week’s menu is unavailable.')
  expect(menuPage(null, after)).toMatch(/14\s*–\s*19 December 2026/)
  const next = {...week!, weekStart: '2026-12-14', days: weekDates('2026-12-14').map(date => ({date, meals: []}))}
  expect(menuPage(next, after)).toContain('upcoming menu')
  expect(menuPage(next, new Date('2026-12-13T18:30:00Z'))).not.toContain('upcoming menu')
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
  const before = menuPage(week, new Date('2026-12-13T12:29:59Z'))
  expect(before).not.toMatch(/cancellation|cancel in kenko/i)
  expect(before).toContain('Cancelled</span>')
  expect(before).toContain('Regular plan</span>')
  expect(before).not.toContain('Delivered</span>')
  expect(before).toContain('Menu updated <time datetime="2026-12-13T10:00:00.000Z">')
  expect(before).toContain('Account checked <time datetime="2026-12-13T10:30:00.000Z">')
  expect(before).toContain('Subscription paused.')
  expect(menuPage(week, new Date('2026-12-23T00:00:00Z'), {archived: true})).not.toContain('Subscription paused.')
  expect(before).toContain('src="https://i.postimg.cc/abc/example.jpg"')
  expect(before).toContain('Photo unavailable')
})

test('links only to valid dated history and shows only named meals on archive pages', () => {
  const now = new Date('2026-12-14T10:00:00Z')
  const keys = ['2026-12-14', '2026-12-07', '2026-12-14', '../private']
  const history = menuPage(null, now, {history: true, weeks: keys})
  expect(history).toContain('href="/history/2026-12-07"')
  expect(history.indexOf('/history/2026-12-14')).toBeLessThan(history.indexOf('/history/2026-12-07'))
  expect(history).not.toContain('../private')
  const week = parseWeek({weekStart: keys[1], updatedAt: now.toISOString(), days: weekDates(keys[1]).map(date => ({date, meals: []}))})
  if (!week) throw new Error('Expected a valid test snapshot')
  week.days[5].meals.push({slot: 'Lunch', dish: null, status: 'packed'})
  week.days[2].meals.push({slot: 'Dinner', dish: 'Curry <b> Served with rice & peas With herbs', status: 'delivered'})
  const archived = menuPage(week, now, {archived: true})
  expect(archived).toContain('<h3>Curry &lt;b&gt;</h3><p class="subtitle">With rice &amp; peas With herbs</p>')
  expect(archived).toContain('Delivered</span>')
  expect(archived).not.toMatch(/Dish not recorded|Packed<|No order recorded/)
  expect(archived).not.toContain('#day-' + week.days[5].date)
  expect(archived).toContain('#day-' + week.days[2].date)
  expect(archived).toContain('property="og:title"')
  expect(archived).not.toContain('noindex')
  expect(archived).not.toContain('last menu')
})
