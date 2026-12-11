import {z} from 'zod'
import {calendar} from './calendar.ts'
import type {IWeek} from './week.ts'

const correction = z.strictObject({
  date: z.iso.date().refine(date => new Date(date).getUTCDay() !== 0),
  slot: z.enum(['Lunch', 'Dinner']),
  status: z.enum(['cancelled', 'scheduled', 'packed', 'delivered', 'paused']),
})

type TCorrection = z.infer<typeof correction>

export function parseCorrection(raw: unknown) {
  const result = correction.safeParse(raw)
  return result.success ? result.data : null
}

export function correctionKey(item: TCorrection) {
  const {monday} = calendar(new Date(item.date))
  return `confirmations/${monday}/${item.date}/${item.slot}`
}

export function applyCorrections(week: IWeek, items: TCorrection[]): IWeek {
  if (!items.length) return week
  const days = week.days.map(day => {
    const updates = items.filter(item => item.date === day.date)
    if (!updates.length) return day

    const meals = [...day.meals]
    for (const item of updates) {
      const status = {status: item.status, statusSource: 'owner' as const}
      if (!meals.some(meal => meal.slot === item.slot)) {
        meals.push({slot: item.slot, dish: null, ...status})
        continue
      }
      for (const [i, meal] of meals.entries()) {
        if (meal.slot === item.slot) meals[i] = {...meal, ...status}
      }
    }
    return {...day, meals}
  })
  return {...week, days}
}
