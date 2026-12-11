import {z} from 'zod'
import {weekDates} from './calendar.ts'
import {publicMealImage} from './photo.ts'

const instant = z.iso.datetime({offset: true})
const mealImage = z.string().refine(url => !!publicMealImage(url))

const slot = z.enum(['Lunch', 'Dinner'])

const snapshot = z.object({
  weekStart: z.iso.date(),
  updatedAt: instant,
  subscribedSlots: z.array(slot).min(1).max(2).optional(),
  statusCheckedAt: instant.optional(),
  accountStatus: z.literal('paused').optional(),
  days: z.array(z.object({
    date: z.iso.date(),
    meals: z.array(z.object({
      slot,
      dish: z.string().trim().min(1).nullable(),
      image: mealImage.optional(),
      nutrition: z.object({
        basis: z.enum(['serving', 'standardBox']), variant: z.enum(['veg', 'nonveg']),
        proteinG: z.number().nonnegative(), carbsG: z.number().nonnegative(), fatG: z.number().nonnegative(),
        kcal: z.number().nonnegative(), fibreG: z.number().nonnegative().optional(), servingG: z.number().positive().optional(),
        needsReview: z.boolean(),
      }).optional(),
      statusSource: z.enum(['kenko', 'owner']).optional(),
      status: z.enum(['planned', 'scheduled', 'cancelled', 'paused', 'packed', 'delivered']).optional(),
    })),
  })).length(6),
})

export type IWeek = z.infer<typeof snapshot>

export function hasNamedMeals(week: IWeek | null): week is IWeek {
  return !!week?.days.some(day => day.meals.some(meal => meal.dish))
}

export function parseWeek(raw: unknown): IWeek | null {
  const result = snapshot.safeParse(raw)
  if (!result.success) return null

  const week = result.data
  if (new Date(week.weekStart).getUTCDay() !== 1) return null

  const dates = weekDates(week.weekStart)
  week.days.sort((a, b) => a.date.localeCompare(b.date))
  if (!week.days.every((day, i) => day.date === dates[i])) return null

  return week
}
