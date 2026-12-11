import {publicMealImage} from '../menu/photo.ts'
import {perServing} from './nutrition.ts'
import {weekDates} from '../menu/calendar.ts'
import type {IWeek} from '../menu/week.ts'
import type {IMenuRow, IPreferences} from './client.ts'

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const slots = ['Lunch', 'Dinner'] as const
const anchor = Date.UTC(2026, 0, 19)

export const preferenceKeys = ['status', 'meal_chosen', ...days.flatMap(day =>
  ['m1_count', 'm2_count', 'm1_chosen', 'm2_chosen'].map(key => day.toLowerCase() + '_' + key),
)]

export function rotation(monday: string) {
  const weeks = Math.floor((Date.parse(monday + 'T00:00:00Z') - anchor) / 604_800_000)
  return ((weeks % 4 + 4) % 4) + 1
}

function selectedDish(title: string, choice: string | number | undefined) {
  if (choice !== 'Veg' && choice !== 'Non Veg' && choice !== 'Non-Veg') throw new Error('Unknown meal choice')
  const dish = title.replace(/\b(paneer|tofu|soya)\/chicken\b/gi, match => match.split('/')[choice === 'Veg' ? 0 : 1])
  if (dish.includes('/')) throw new Error('Ambiguous menu variant')

  return dish.trim()
}

export function isPaused(status: unknown) {
  return typeof status === 'string' && status.trim().toLowerCase() === 'paused'
}

export function regularWeek(start: string, updatedAt: Date, prefs: IPreferences, rows: IMenuRow[]): IWeek {
  if (isPaused(prefs.status)) {
    return {weekStart: start, updatedAt: updatedAt.toISOString(), accountStatus: 'paused',
      days: weekDates(start).map(date => ({date, meals: []}))}
  }
  const chosen = String(prefs.meal_chosen).split(',').map(slot => slot.trim())
  const subscribedSlots = slots.filter(slot => chosen.includes(slot))
  if (prefs.status !== 'Active' || subscribedSlots.length !== chosen.length) throw new Error('Subscription needs review')

  return {
    weekStart: start,
    subscribedSlots,
    updatedAt: updatedAt.toISOString(),
    days: weekDates(start).map((date, i) => {
      const meals = slots.flatMap((slot, j) => {
        if (!subscribedSlots.includes(slot)) return []
        const prefix = days[i].toLowerCase() + '_m' + (j + 1)
        const count = prefs[prefix + '_count']
        if (count === 0) return []
        if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 1) throw new Error('Missing meal quantity')
        const matches = rows.filter(row => row.day === days[i] && row.mealType === slot)
        if (matches.length !== 1) throw new Error('Expected one regular dish for ' + days[i] + ' ' + slot)

        const {dishName, image} = matches[0]
        const publicImage = publicMealImage(image)
        const choice = prefs[prefix + '_chosen']
        const dish = selectedDish(dishName, choice)
        const nutrition = perServing(matches[0], choice === 'Veg' ? 'veg' : 'nonveg')
        return [{slot, dish, ...(publicImage && {image: publicImage}), ...(nutrition && {nutrition})}]
      })

      return {date, meals}
    }),
  }
}
