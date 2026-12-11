import {weekDates} from '../menu/calendar.ts'

const utc = {timeZone: 'UTC'} as const
const ist = {timeZone: 'Asia/Kolkata'} as const
const range = new Intl.DateTimeFormat('en-GB', {...utc, day: 'numeric', month: 'long', year: 'numeric'})
const timestamp = new Intl.DateTimeFormat('en-GB', {...ist, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true})

export const weekday = new Intl.DateTimeFormat('en-GB', {...utc, weekday: 'long'})
export const shortDay = new Intl.DateTimeFormat('en-GB', {...utc, weekday: 'short'})
export const shortDate = new Intl.DateTimeFormat('en-GB', {...utc, day: 'numeric', month: 'short'})

export function weekRange(monday: string, includeYear = true) {
  const dates = weekDates(monday)
  const start = new Date(dates[0])
  const end = new Date(dates[5])
  const formatter = includeYear || start.getUTCFullYear() !== end.getUTCFullYear() ? range : shortDate
  return formatter.formatRange(start, end)
}

export function timeLabel(iso: string) {
  return timestamp.format(new Date(iso)) + ' IST'
}
