import {calendar} from '../menu/calendar.ts'
import type {IWeek} from '../menu/week.ts'
import {loadPlan, type IKenkoConfig} from './client.ts'
import {preferenceKeys, regularWeek, rotation} from './regular.ts'

export function preserveRecords(week: IWeek, previous: IWeek | null, today: string): IWeek {
  if (!previous || previous.weekStart !== week.weekStart) return week
  const history = new Map(previous.days.map(day => [day.date, day.meals]))

  return {
    ...week,
    ...(previous.statusCheckedAt && {statusCheckedAt: previous.statusCheckedAt}),
    days: week.days.map(day => {
      const saved = history.get(day.date) ?? []
      if (week.accountStatus === 'paused' && day.date >= today) {
        const meals = saved.filter(meal => meal.status === 'delivered' || meal.status === 'cancelled' || meal.status === 'packed')
        return {...day, meals}
      }
      const meals = day.date < today ? [...saved] : [...day.meals]
      for (const observed of saved) {
        if (!observed.status || observed.status === 'planned') continue
        const index = meals.findIndex(meal => meal.slot === observed.slot)
        if (index === -1) meals.push(observed)
        else meals[index] = observed
      }
      return {...day, meals: meals.map(meal => {
        if (meal.image) return meal
        const matching = day.meals.find(m => m.slot === meal.slot && m.dish === meal.dish)
        return matching?.image ? {...meal, image: matching.image} : meal
      })}
    }),
  }
}

export async function loadWeek(start: string, now: Date, env: IKenkoConfig, previous: IWeek | null) {
  const {prefs, rows} = await loadPlan(rotation(start), preferenceKeys, env)
  const week = regularWeek(start, now, prefs, rows)
  return preserveRecords(week, previous, calendar(now).today)
}
