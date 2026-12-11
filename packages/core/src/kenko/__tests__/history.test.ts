import {expect, test} from 'bun:test'
import {weekDates} from '../../menu/calendar.ts'
import type {IWeek} from '../../menu/week.ts'
import {regularWeek} from '../regular.ts'
import {menuPage} from '@kenko-menu/core/viewer'
import {preserveRecords} from '../load-week.ts'

test('menu refresh preserves observed meals even when preferences or dish names change', () => {
  const start = '2026-12-07'
  const previous: IWeek = {
    weekStart: start, updatedAt: start+'T01:00:00Z', statusCheckedAt: start+'T02:00:00Z',
    days: weekDates(start).map(date => ({date, meals: []})),
  }
  previous.days[0].meals.push({slot:'Lunch', dish:'Saffron pulao', status:'delivered', statusSource:'owner'})
  previous.days[3].meals.push({slot:'Dinner', dish:'Paneer bowl', status:'cancelled', statusSource:'kenko'})
  const next = {weekStart:start, updatedAt:'2026-12-10T01:00:00Z', days: weekDates(start).map(date => ({date, meals:[{slot:'Lunch' as const,dish:'New dish'}]}))}
  const actual = preserveRecords(next, previous, '2026-12-10')

  expect(actual.days[0]).toEqual(previous.days[0])
  expect(actual.days[3].meals).toEqual([...next.days[3].meals, ...previous.days[3].meals])
  expect(actual.statusCheckedAt).toBe(previous.statusCheckedAt)
})

test('an active pause clears projected meals, preserves history and allows a same-week restart', () => {
  const start = '2026-12-07'
  const now = new Date('2026-12-09T08:00:00Z')
  const previous: IWeek = {weekStart: start, updatedAt: start + 'T08:00:00Z',
    days: weekDates(start).map(date => ({date, meals: [{slot: 'Lunch', dish: 'Paneer'}]}))}
  previous.days[0].meals[0].status = 'delivered'
  const pause = regularWeek(start, now, {status:'Paused'}, [])
  const week = preserveRecords(pause, previous, '2026-12-09')
  expect(week.days[0].meals).toEqual(previous.days[0].meals)
  expect(week.days.slice(2).every(day => !day.meals.length)).toBe(true)
  const next = regularWeek('2026-12-14', now, {status:'Paused'}, [])
  const page = menuPage(next, new Date('2026-12-14T08:00:00Z'), new URL('https://menu.example'))
  expect(page).toContain('Subscription paused.')
  expect(page).not.toContain('No meal listed')
  expect(page).not.toContain('class="day-nav"')
  const resumed = preserveRecords(previous, week, '2026-12-11')
  expect(resumed.days[2].meals).toEqual([])
  expect(resumed.days[4].meals).toEqual(previous.days[4].meals)
})
