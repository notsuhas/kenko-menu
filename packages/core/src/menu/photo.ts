export function publicMealImage(value?: string) {
  return value && /^https:\/\/i\.postimg\.cc\/[A-Za-z0-9_%./~+-]+$/.test(value) ? value : undefined
}

export function mealPhotoPath(weekStart: string, image?: string) {
  const source = publicMealImage(image)
  return source && '/photos/' + weekStart + new URL(source).pathname
}
