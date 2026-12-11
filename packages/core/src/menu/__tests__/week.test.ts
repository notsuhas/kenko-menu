import {expect, test} from 'bun:test'
import {weekDates} from '../calendar.ts'
import {parseWeek} from '../week.ts'

test('accepts each date once and returns meals in calendar order', () => {
  const dates = weekDates('2026-12-07')
  const days = dates.map(date => ({date, meals: []}))
  const week = {weekStart: dates[0], updatedAt: '2026-12-07T00:00:00+05:30', days}

  expect(parseWeek({...week, days: [...days].reverse()})?.days).toEqual(days)
  expect(parseWeek({...week, days: days.map(() => days[0])})).toBeNull()
  expect(parseWeek({...week, days: [{date: dates[0], meals: [{slot: 'Lunch', dish: '  '}]}, ...days.slice(1)]})).toBeNull()
})
