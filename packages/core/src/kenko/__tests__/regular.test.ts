import {expect, test} from 'bun:test'
import {nutritionFields, perServing} from '../nutrition.ts'
import {regularWeek, rotation} from '../regular.ts'

test('Kenko rotates through December, the year boundary, and dates before its anchor', () => {
  expect(['2026-01-12','2026-01-19','2026-12-07','2026-12-14','2026-12-21','2026-12-28','2027-01-04'].map(rotation))
    .toEqual([4, 1, 3, 4, 1, 2, 3])
})

test('selects a subscribed dish and refuses an ambiguous regular menu', () => {
  const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
  const prefs: Record<string,string | number> = {status: 'Active', meal_chosen: 'Lunch , Dinner'}
  for (const day of days) {
    prefs[day.toLowerCase() + '_m1_count'] = day === 'Friday' ? 1 : 0
    prefs[day.toLowerCase() + '_m2_count'] = 0
  }
  prefs.friday_m1_chosen = 'Veg'
  const row = {day: 'Friday', mealType: 'Lunch', dishName: 'Kung Pao Tofu/Chicken Meal Shanghai Noodles Served with & Tempered Snap Beans'}
  const build = (rows: typeof row[]) => regularWeek('2026-12-07', new Date(0), prefs, rows)
  expect(build([row]).days[4].meals).toEqual([{slot:'Lunch', dish:'Kung Pao Tofu Meal Shanghai Noodles Served with & Tempered Snap Beans'}])
  expect(() => build([row,row])).toThrow('Expected one')
  expect(() => build([])).toThrow('Expected one')
})

test('dinner-only uses the dinner preferences even when lunch fields are stale', () => {
  const prefs: Record<string, string | number> = {status: 'Active', meal_chosen: 'Dinner'}
  for (const day of ['monday','tuesday','wednesday','thursday','friday','saturday']) {
    prefs[day + '_m2_count'] = day === 'tuesday' ? 1 : 0
  }
  Object.assign(prefs, {tuesday_m1_count: 1, tuesday_m1_chosen: 'Veg', tuesday_m2_chosen: 'Non Veg'})
  const rows = [{day: 'Tuesday', mealType: 'Dinner', dishName: 'Paneer/Chicken curry'}]
  const build = () => regularWeek('2026-12-07', new Date(0), prefs, rows)
  expect(build().days[1].meals).toEqual([{slot: 'Dinner', dish: 'Chicken curry'}])
  prefs.meal_chosen = 'Breakfast'
  expect(build).toThrow('Subscription needs review')
})

test('serving macros follow the selected variant, portion basis and review flag', () => {
  const profile = (protein: number) => ({mapValue: {fields: {
    protein: {doubleValue: protein}, carbs: {integerValue: '25'}, fat: {integerValue: '0'}, kcal: {doubleValue: 221},
  }}})
  const row = nutritionFields.parse({
    nutritionPerServing: {mapValue: {fields: {veg: profile(12)}}},
    nutritionServingG: {mapValue: {fields: {veg: {integerValue: '180'}}}},
    nutritionStdBox: {mapValue: {fields: {veg: profile(21), nonveg: profile(35)}}},
    nutritionNeedsReview: {booleanValue: true},
  })
  expect(perServing(row, 'veg')).toEqual({variant: 'veg', basis: 'serving', servingG: 180,
    proteinG: 12, carbsG: 25, fatG: 0, kcal: 221, needsReview: true})
  expect(perServing(row, 'nonveg')).toEqual({variant: 'nonveg', basis: 'standardBox',
    proteinG: 35, carbsG: 25, fatG: 0, kcal: 221, needsReview: true})
  expect(perServing({nutritionPerServing: row.nutritionPerServing}, 'nonveg')).toBeUndefined()
})
