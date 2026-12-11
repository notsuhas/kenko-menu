import {weekDates} from '../menu/calendar.ts'

const utc = {timeZone: 'UTC'} as const
const ist = {timeZone: 'Asia/Kolkata'} as const
const range = new Intl.DateTimeFormat('en-GB', {...utc, day: 'numeric', month: 'long', year: 'numeric'})
const timestamp = new Intl.DateTimeFormat('en-GB', {...ist, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true})

export const weekday = new Intl.DateTimeFormat('en-GB', {...utc, weekday: 'long'})
export const shortDay = new Intl.DateTimeFormat('en-GB', {...utc, weekday: 'short'})
export const shortDate = new Intl.DateTimeFormat('en-GB', {...utc, day: 'numeric', month: 'short'})

export function weekRange(monday: string) {
  const dates = weekDates(monday)
  return range.formatRange(new Date(dates[0]), new Date(dates[5]))
}

export function timeLabel(iso: string) {
  return '<time datetime="' + new Date(iso).toISOString() + '">' + timestamp.format(new Date(iso)) + ' IST</time>'
}

export function escapeText(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}
