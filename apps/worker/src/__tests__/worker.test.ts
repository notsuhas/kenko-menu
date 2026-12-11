import {expect, spyOn, test} from 'bun:test'
import {eq} from 'drizzle-orm'
import {parseWeek, weekDates} from '@kenko-menu/core'
import {menuPage} from '@kenko-menu/core/viewer'
import worker from '../index.ts'
import {currentWeek, listWeeks, refresh, savedWeek, saveWeek} from '../ledger.ts'
import {corrections, weeks} from '../schema.ts'
import {testDatabase} from './database.ts'

const connection = testDatabase()

async function bindings() {
  const {binding, db: store} = await connection
  const env = {
    MENU_DB: binding,
    ASSETS: {async fetch(request: Request) { return new Response(new URL(request.url).pathname) }},
  }
  const send = (path: string, method = 'GET') => worker.fetch(new Request('https://menu.example' + path, {method}), env)

  return {store, env, send}
}

function snapshot(weekStart: string, now: Date, dish: string) {
  const days = weekDates(weekStart).map(date => ({date, meals: [{slot: 'Lunch', dish}]}))
  const week = parseWeek({weekStart, updatedAt: now.toISOString(), days})
  if (!week) throw new Error('Invalid fixture')
  return week
}

test('the scheduled entrypoint publishes the upcoming public menu from the account provider', async () => {
  const {env, store, send} = await bindings()
  const config = {...env, KENKO_EMAIL: 'sample@example.test', KENKO_PASSWORD: 'sample', FIREBASE_API_KEY: 'sample'}
  const prefs: Record<string, object> = {status: {stringValue: 'Active'}, meal_chosen: {stringValue: 'Lunch'}}
  for (const day of ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']) {
    prefs[day + '_m1_count'] = {integerValue: day === 'monday' ? '1' : '0'}
  }
  prefs.monday_m1_chosen = {stringValue: 'Veg'}
  const fields = {day: {stringValue: 'Monday'}, mealType: {stringValue: 'Lunch'}, dishName: {stringValue: 'Tofu/Chicken bowl'},
    nutritionStdBox: {mapValue: {fields: {veg: {mapValue: {fields: {
      protein: {doubleValue: 15.5}, carbs: {integerValue: '20'}, fat: {integerValue: '5'}, kcal: {integerValue: '187'},
    }}}}}}, nutritionNeedsReview: {booleanValue: false}}
  const network: {fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>} = globalThis
  const upstream = spyOn(network, 'fetch').mockImplementation(async (input, init) => {
    expect(init?.redirect).toBe('manual')
    const url = new URL(String(input))
    if (url.pathname.endsWith(':signInWithPassword')) return Response.json({localId: 'test', idToken: 'sample'})
    if (url.pathname.includes('/users/')) return Response.json({fields: prefs})
    if (url.pathname.endsWith(':runQuery')) {
      const query = JSON.parse(String(init?.body)).structuredQuery
      expect(query.where.fieldFilter.value.integerValue).toBe('4')
      return Response.json([{document: {fields}}])
    }
    throw new Error('Unexpected request')
  })
  try {
    await worker.scheduled({scheduledTime: Date.parse('2026-12-13T15:30:00Z')}, config)
    expect((await savedWeek(store, '2026-12-14'))?.weekStart).toBe('2026-12-14')
    const displayTime = new Date('2026-12-14T10:00:00Z')
    const current = menuPage(await currentWeek(store, displayTime), displayTime, new URL('https://menu.example'))
    expect(current).toContain('Tofu bowl')
    expect(current).toContain('Protein 15.5 g')
    expect(current).toContain('Per standard box')
    expect(current).not.toContain('>Dinner</span>')
    const page = await send('/history/2026-12-14')
    expect(await page.text()).toContain('Tofu bowl')
    expect(page.headers.get('Referrer-Policy')).toBe('no-referrer')
  } finally {
    upstream.mockRestore()
  }
})

test('rollover preserves the previous week on failure and reconciles it independently through Monday', async () => {
  const {store} = await bindings()
  const previous = '2026-12-07'
  const next = '2026-12-14'
  const first = new Date('2026-12-13T15:30:00Z')
  const original = snapshot(previous, new Date('2026-12-09T12:00:00Z'), 'Original')
  await saveWeek(store, original)
  await expect(refresh(store, {}, first, async () => { throw new Error('Account unavailable') }))
    .rejects.toThrow('Weekly menu refresh failed')
  expect(await savedWeek(store, previous)).toEqual(original)

  const second = new Date('2026-12-13T15:45:00Z')
  await refresh(store, {}, second, async (start, now, _, prior) => {
    if (start === previous) expect(prior?.days[5].meals[0].dish).toBe('Original')
    return snapshot(start, now, start === next ? 'Upcoming' : 'Confirmed')
  })
  const archived = await savedWeek(store, previous)
  expect(archived?.days[5].meals[0].dish).toBe('Confirmed')
  expect(archived?.days[0].meals[0].dish).toBe('Original')
  expect((await savedWeek(store, next))?.weekStart).toBe(next)

  const afterGrace = new Date('2026-12-15T00:00:00Z')
  await refresh(store, {}, afterGrace, async (start, now, _, prior) => {
    expect(start).toBe(next)
    expect(prior?.days[0].meals[0].dish).toBe('Upcoming')
    return snapshot(start, now, 'Changed')
  })
  expect(await savedWeek(store, previous)).toEqual(archived)
  expect((await savedWeek(store, next))?.days[0].meals[0].dish).toBe('Changed')
})

test('public history lists named weeks newest first and hides empty weeks', async () => {
  const {store, send} = await bindings()
  const monday = '2020-01-06'
  await saveWeek(store, snapshot(monday, new Date('2020-01-07Z'), 'Saved dish'))
  const empty = snapshot('2020-01-13', new Date('2020-01-13Z'), 'Example')
  for (const day of empty.days) day.meals[0].dish = null
  await saveWeek(store, empty)
  await saveWeek(store, snapshot('2020-01-20', new Date('2020-01-20Z'), 'Newest'))
  expect(await listWeeks(store)).toEqual(['2020-01-20', monday])
  expect((await send('/history/2020-01-13')).status).toBe(404)
  expect(await (await send('/history')).text()).toContain('/history/' + monday)
  expect(await (await send('/history/' + monday)).text()).toContain('Saved dish')
  expect((await send('/history/2020-01-27', 'HEAD')).status).toBe(404)
})

test('the viewer serves public pages and assets and rejects unknown routes and writes', async () => {
  const {send} = await bindings()
  for (const path of ['/s/wrong', '/week.json', '/weeks/2020-01-06.json', '/refresh']) {
    expect((await send(path)).status).toBe(404)
  }
  for (const path of ['/', '/history', '/history/2020-01-06']) {
    expect((await send(path, 'POST')).status).toBe(404)
  }
  expect((await send('/', 'HEAD')).status).toBe(200)
  expect(await (await send('/history', 'HEAD')).text()).toBe('')
  expect(await (await send('/menu.css?v=1')).text()).toBe('/menu.css')
  expect(await (await send('/favicon.svg')).text()).toBe('/favicon.svg')
})

test('Thursday dinner corrections survive a refresh and can be restored without changing lunch', async () => {
  const {store, send} = await bindings()
  const start = '2026-12-07'
  const now = new Date('2026-12-10T13:00:00Z')
  const update = {date: '2026-12-10', slot: 'Dinner', status: 'cancelled'} as const
  const week = snapshot(start, now, 'Lunch dish')
  week.days[3].meals.push({slot: 'Dinner', dish: 'Dinner dish', status: 'scheduled', statusSource: 'kenko'})
  await saveWeek(store, week)
  await store.insert(corrections).values(update)

  expect((await currentWeek(store, now))?.days[3].meals).toEqual([
    {slot: 'Lunch', dish: 'Lunch dish'},
    {slot: 'Dinner', dish: 'Dinner dish', status: 'cancelled', statusSource: 'owner'},
  ])
  const next = new Date(+now + 900_000)
  await refresh(store, {}, next, async () => ({...week, updatedAt: next.toISOString()}))
  expect(await (await send('/history/' + start)).text()).toContain('Cancelled · Owner reported')
  await store.update(corrections).set({status: 'scheduled'}).where(eq(corrections.slot, 'Dinner'))
  expect((await savedWeek(store, start))?.days[3].meals[1].status).toBe('scheduled')
  expect((await store.select().from(weeks).where(eq(weeks.start, start)).get())?.snapshot.days[3].meals[1].statusSource).toBe('kenko')
})

test('an older refresh cannot overwrite a newer menu', async () => {
  const {db} = await connection
  const start = '2026-12-07'
  await saveWeek(db, snapshot(start, new Date('2026-12-07T13:00Z'), 'New'))
  await saveWeek(db, snapshot(start, new Date('2026-12-07T11:00Z'), 'Old'))
  expect((await savedWeek(db, start))?.days[0].meals[0].dish).toBe('New')
})

test('only saved meal images receive a reusable photo response', async () => {
  const {store, send} = await bindings()
  const start = '2026-12-07'
  const week = snapshot(start, new Date(start), 'Paneer')
  const source = 'https://i.postimg.cc/abc/paneer%20bowl.jpg'
  week.days[0].meals[0].image = source
  await saveWeek(store, week)
  const upstream = spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('image', {
    headers: {'Content-Type': 'image/jpeg', 'Cache-Control': 'no-cache'},
  })).mockResolvedValueOnce(new Response('Temporary failure', {status: 503}))
  try {
    const path = '/photos/' + start + '/abc/paneer%20bowl.jpg'
    expect((await send(path + '.missing')).status).toBe(404)
    expect(upstream).not.toHaveBeenCalled()
    const photo = await send(path)
    expect(upstream).toHaveBeenCalledWith(source, {redirect: 'manual'})
    expect(photo.headers.get('Cache-Control')).toBe('public, max-age=604800')
    expect(await photo.text()).toBe('image')
    const failure = await send(path)
    expect(failure.status).toBe(502)
    expect(failure.headers.get('Cache-Control')).toBe('no-store')
  } finally {
    upstream.mockRestore()
  }
})
