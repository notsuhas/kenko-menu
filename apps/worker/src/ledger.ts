import {and, between, desc, eq, lt, or} from 'drizzle-orm'
import type {DrizzleD1Database} from 'drizzle-orm/d1'
import {applyCorrections, calendar, hasNamedMeals, parseWeek, type IWeek} from '@kenko-menu/core'
import {loadWeek, type IKenkoConfig} from '@kenko-menu/core/kenko'
import {corrections, weeks} from './schema.ts'

export async function saveWeek(db: DrizzleD1Database, week: IWeek) {
  const values = {snapshot: week, named: hasNamedMeals(week), updatedAt: Date.parse(week.updatedAt)}
  await db.insert(weeks).values({start: week.weekStart, ...values}).onConflictDoUpdate({
    target: weeks.start, set: values, setWhere: lt(weeks.updatedAt, values.updatedAt),
  })
}

export async function rawSavedWeek(db: DrizzleD1Database, start: string) {
  const row = await db.select({snapshot: weeks.snapshot}).from(weeks).where(eq(weeks.start, start)).get()
  return row?.snapshot ?? null
}

export async function listWeeks(db: DrizzleD1Database) {
  const rows = await db.select({start: weeks.start}).from(weeks).where(eq(weeks.named, true)).orderBy(desc(weeks.start))
  return rows.map(row => row.start)
}

async function withCorrections(db: DrizzleD1Database, week: IWeek) {
  const items = await db.select().from(corrections).where(between(corrections.date, week.weekStart, week.days[5].date))
  return applyCorrections(week, items)
}

export async function currentWeek(db: DrizzleD1Database, now: Date) {
  const start = calendar(now).expectedWeekStart
  const row = await db.select({snapshot: weeks.snapshot}).from(weeks)
    .where(or(eq(weeks.start, start), and(lt(weeks.start, start), eq(weeks.named, true))))
    .orderBy(desc(weeks.start)).limit(1).get()
  return row ? withCorrections(db, row.snapshot) : null
}

export async function savedWeek(db: DrizzleD1Database, start: string) {
  const week = await rawSavedWeek(db, start)
  return hasNamedMeals(week) ? withCorrections(db, week) : null
}

async function refreshDate(store: DrizzleD1Database, config: IKenkoConfig, start: string, now: Date,
  previous: IWeek | null, current: boolean, load: typeof loadWeek) {
  if (previous && Date.parse(previous.updatedAt) >= +now) return

  let week = parseWeek(await load(start, now, config, previous))
  if (!week || week.weekStart !== start) throw new Error('Invalid weekly menu')
  if (!current && previous) {
    const saturday = week.days[5]
    if (JSON.stringify(previous.days[5]) === JSON.stringify(saturday)) return
    week = {...previous, updatedAt: week.updatedAt, days: [...previous.days.slice(0, 5), saturday]}
  }

  await saveWeek(store, week)
}

export async function refresh(store: DrizzleD1Database, config: IKenkoConfig, now: Date, load = loadWeek) {
  const {today, expectedWeekStart: start} = calendar(now)
  const previous = await rawSavedWeek(store, start)
  async function refreshPreviousSaturday() {
    if (today > start) return
    const last = new Date(Date.parse(start) - 7 * 86_400_000).toISOString().slice(0, 10)
    const archived = await rawSavedWeek(store, last)
    if (archived) await refreshDate(store, config, last, now, archived, false, load)
  }

  const results = await Promise.allSettled([
    refreshDate(store, config, start, now, previous, true, load),
    refreshPreviousSaturday(),
  ])
  if (results.some(result => result.status === 'rejected')) throw new Error('Weekly menu refresh failed')
}
