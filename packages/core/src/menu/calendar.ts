const DAY = 86_400_000
const local = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', hourCycle: 'h23',
})

function isoDay(epoch: number) {
  return new Date(epoch).toISOString().slice(0, 10)
}

export function calendar(now: Date) {
  const parts = Object.fromEntries(local.formatToParts(now).map(part => [part.type, part.value]))
  const today = `${parts.year}-${parts.month}-${parts.day}`
  const date = new Date(today + 'T00:00:00Z')
  const sinceMonday = (date.getUTCDay() + 6) % 7
  const monday = isoDay(+date - sinceMonday * DAY)
  const expectedWeekStart = sinceMonday === 6 && Number(parts.hour) >= 21 ? isoDay(+date + DAY) : monday

  return {today, monday, expectedWeekStart}
}

export function weekDates(monday: string) {
  const start = Date.parse(monday + 'T00:00:00Z')

  return Array.from({length: 6}, (_, i) => isoDay(start + i * DAY))
}
