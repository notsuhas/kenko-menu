import {z} from 'zod'

const quantity = z.union([
  z.object({doubleValue: z.number()}).transform(v => v.doubleValue),
  z.object({integerValue: z.string().regex(/^\d+$/)}).transform(v => Number(v.integerValue)),
]).pipe(z.number().nonnegative())

const profile = z.object({mapValue: z.object({fields: z.object({
  protein: quantity, carbs: quantity, fat: quantity, kcal: quantity, fibre: quantity.optional(),
})})}).transform(v => v.mapValue.fields)

function variants<T extends z.ZodType>(schema: T) {
  return z.object({mapValue: z.object({fields: z.object({
    veg: schema.optional().catch(undefined), nonveg: schema.optional().catch(undefined),
  })})}).transform(v => v.mapValue.fields).optional().catch(undefined)
}

export const nutritionFields = z.object({
  nutritionPerServing: variants(profile),
  nutritionStdBox: variants(profile),
  nutritionServingG: variants(quantity),
  nutritionNeedsReview: z.object({booleanValue: z.boolean()}).transform(v => v.booleanValue).optional().catch(undefined),
})

export function perServing(row: z.infer<typeof nutritionFields>, variant: 'veg' | 'nonveg') {
  const serving = row.nutritionPerServing?.[variant]
  const profile = serving ?? row.nutritionStdBox?.[variant]
  if (!profile) return
  const servingG = serving && row.nutritionServingG?.[variant]
  return {
    basis: serving ? 'serving' as const : 'standardBox' as const, variant,
    proteinG: profile.protein, carbsG: profile.carbs, fatG: profile.fat, kcal: profile.kcal,
    ...(profile.fibre !== undefined && {fibreG: profile.fibre}),
    ...(servingG && {servingG}), needsReview: row.nutritionNeedsReview !== false,
  }
}
