import {expect, test} from 'bun:test'
import {applyCorrections, correctionKey, parseCorrection} from '../corrections.ts'
import {weekDates} from '../calendar.ts'

test('an owner can record a missing slot without inventing a dish or accepting free text', () => {
  const day = '2026-12-10'
  const correction = parseCorrection({date: day, slot: 'Dinner', status: 'cancelled'})
  if (!correction) throw new Error('Expected a valid correction')

  const week = {weekStart: '2026-12-07', updatedAt: '2026-12-07T07:30:00Z', days: weekDates('2026-12-07').map(date => ({date, meals: []}))}
  expect(correctionKey(correction)).toBe('confirmations/2026-12-07/2026-12-10/Dinner')
  expect(applyCorrections(week, [correction]).days[3].meals)
    .toEqual([{slot: 'Dinner', dish: null, status: 'cancelled', statusSource: 'owner'}])
  expect(week.days[3].meals).toEqual([])
  for (const invalid of [{status: 'free text'}, {date: '2026-12-13'}, {date: '2026-02-30'}, {slot: 'Snack'}, {note: 'private'}]) {
    expect(parseCorrection({...correction, ...invalid})).toBeNull()
  }
})
