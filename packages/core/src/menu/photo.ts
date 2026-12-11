export function publicMealImage(value?: string) {
  return value && /^https:\/\/i\.postimg\.cc\/[A-Za-z0-9_%./~+-]+$/.test(value) ? value : undefined
}
