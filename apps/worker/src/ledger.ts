import {applyCorrections, calendar, correctionKey, hasNamedMeals, parseCorrection, parseWeek, type IWeek} from '@kenko-menu/core'
import {loadWeek, type IKenkoConfig} from '@kenko-menu/core/kenko'

export interface IMenuStore {
  get(key: string): Promise<string | null>
  put(key: string, value: string, options?: {metadata: {named: boolean}}): Promise<void>
  list(options: {prefix: string, limit: number, cursor?: string}): Promise<{
    keys: {name: string, metadata?: {named?: boolean} | null}[], list_complete: boolean, cursor?: string
  }>
}

const currentKey = 'week.json'
const prefix = 'weeks/'

function weekKey(start: string) {
  return prefix + start + '.json'
}

async function read(store: IMenuStore, key: string) {
  const raw = await store.get(key)
  if (!raw) return null

  try {
    return parseWeek(JSON.parse(raw))
  } catch {
    return null
  }
}

async function rawSavedWeek(store: IMenuStore, start: string, legacy?: IWeek | null) {
  const dated = await read(store, weekKey(start))
  if (dated?.weekStart === start) return dated

  const fallback = legacy === undefined ? await read(store, currentKey) : legacy
  return fallback?.weekStart === start ? fallback : null
}

async function* keys(store: IMenuStore, prefix: string) {
  let cursor: string | undefined
  do {
    const page = await store.list({prefix, limit: 1000, cursor})
    for (const entry of page.keys) yield entry
    if (page.list_complete) break
    if (!page.cursor || page.cursor === cursor) throw new Error('Invalid menu history cursor')
    cursor = page.cursor
  } while (cursor)
}

export async function listWeeks(store: IMenuStore, legacy?: IWeek | null) {
  const starts = new Set<string>()
  const fallback = legacy === undefined ? await read(store, currentKey) : legacy
  if (hasNamedMeals(fallback)) starts.add(fallback.weekStart)

  for await (const {name, metadata} of keys(store, prefix)) {
    const date = /^weeks\/(\d{4}-\d{2}-\d{2})\.json$/.exec(name)?.[1]
    if (!date) continue
    const monday = new Date(date + 'T00:00:00Z')
    if (monday.getUTCDay() !== 1 || !monday.toISOString().startsWith(date)) continue
    if (metadata?.named ?? hasNamedMeals(await rawSavedWeek(store, date, fallback))) starts.add(date)
    else starts.delete(date)
  }

  return [...starts].sort().reverse()
}

async function rawCurrentWeek(store: IMenuStore, now: Date) {
  const start = calendar(now).expectedWeekStart
  const current = await read(store, weekKey(start))
  if (current?.weekStart === start) return current

  const legacy = await read(store, currentKey)
  if (legacy?.weekStart === start) return legacy

  const starts = await listWeeks(store, legacy)
  for (const date of starts) {
    if (date > start) continue
    const week = await rawSavedWeek(store, date, legacy)
    if (week) return week
  }
  return null
}

async function withCorrections(store: IMenuStore, week: IWeek | null) {
  if (!week) return null
  const prefix = 'confirmations/' + week.weekStart + '/'
  const names = []
  for await (const {name: key} of keys(store, prefix)) {
    if (key.startsWith(prefix) && /^\d{4}-\d{2}-\d{2}\/(Lunch|Dinner)$/.test(key.slice(prefix.length))) names.push(key)
  }
  const items = await Promise.all(names.map(async key => {
    const raw = await store.get(key)
    if (!raw) return null
    try {
      const item = parseCorrection(JSON.parse(raw))
      return item && correctionKey(item) === key ? item : null
    } catch {
      return null
    }
  }))

  return applyCorrections(week, items.filter(item => item !== null))
}

export async function currentWeek(store: IMenuStore, now: Date) {
  return withCorrections(store, await rawCurrentWeek(store, now))
}

export async function savedWeek(store: IMenuStore, start: string) {
  const week = await rawSavedWeek(store, start)
  return hasNamedMeals(week) ? withCorrections(store, week) : null
}

async function refreshDate(store: IMenuStore, config: IKenkoConfig, start: string, now: Date,
  previous: IWeek | null, current: boolean, load: typeof loadWeek) {
  if (previous && Date.parse(previous.updatedAt) >= +now) return

  let week = parseWeek(await load(start, now, config, previous))
  if (!week || week.weekStart !== start) throw new Error('Invalid weekly menu')
  if (!current && previous) {
    const saturday = week.days[5]
    if (JSON.stringify(previous.days[5]) === JSON.stringify(saturday)) return
    week = {...previous, updatedAt: week.updatedAt, days: [...previous.days.slice(0, 5), saturday]}
  }

  const value = JSON.stringify(week)
  await store.put(weekKey(start), value, {metadata: {named: hasNamedMeals(week)}})
  if (current) await store.put(currentKey, value)
}

export async function refresh(store: IMenuStore, config: IKenkoConfig, now: Date, load = loadWeek) {
  const {today, expectedWeekStart: start} = calendar(now)
  const legacy = await read(store, currentKey)
  if (legacy && legacy.weekStart > start) return
  const justArchived = legacy && legacy.weekStart !== start && !await read(store, weekKey(legacy.weekStart))
  if (justArchived) {
    await store.put(weekKey(legacy.weekStart), JSON.stringify(legacy), {metadata: {named: hasNamedMeals(legacy)}})
  }

  const previous = await rawSavedWeek(store, start, legacy)
  async function refreshPreviousSaturday() {
    if (today > start) return
    const last = new Date(Date.parse(start) - 7 * 86_400_000).toISOString().slice(0, 10)
    const archived = await rawSavedWeek(store, last, legacy)
    if (archived && !justArchived) await refreshDate(store, config, last, now, archived, false, load)
  }

  const results = await Promise.allSettled([
    refreshDate(store, config, start, now, previous, true, load),
    refreshPreviousSaturday(),
  ])
  if (results.some(result => result.status === 'rejected')) throw new Error('Weekly menu refresh failed')
}
