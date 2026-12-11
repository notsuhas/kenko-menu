import {expect, spyOn, test} from 'bun:test'
import {correctionKey, parseWeek, weekDates} from '@kenko-menu/core'
import {menuPage} from '@kenko-menu/core/viewer'
import worker from '../index.ts'
import {currentWeek, listWeeks, refresh, savedWeek, type IMenuStore} from '../ledger.ts'

function bindings() {
  const values = new Map<string, string>()
  const store: IMenuStore = {
    async get(key) { return values.get(key) ?? null },
    async put(key, value) { values.set(key, value) },
    async list({prefix}) {
      return {keys: [...values.keys()].filter(k => k.startsWith(prefix)).map(name => ({name})), list_complete: true}
    },
  }
  const env = {
    COACH_TOKEN: 'local-test-only-'.repeat(3),
    MENU_KV: store,
    ASSETS: {async fetch(request: Request) { return new Response(new URL(request.url).pathname) }},
  }
  const send = (path: string, method = 'GET') => worker.fetch(new Request('https://menu.example' + path, {method}), env)

  return {store, values, env, send}
}

function snapshot(weekStart: string, now: Date, dish: string) {
  const days = weekDates(weekStart).map(date => ({date, meals: [{slot: 'Lunch', dish}]}))
  const week = parseWeek({weekStart, updatedAt: now.toISOString(), days})
  if (!week) throw new Error('Invalid fixture')
  return week
}

test('the scheduled entrypoint publishes the upcoming public menu from the account provider', async () => {
  const {env, values, send} = bindings()
  const config = {...env, KENKO_EMAIL: 'sample@example.test', KENKO_PASSWORD: 'sample', FIREBASE_API_KEY: 'sample'}
  const prefs: Record<string, object> = {status: {stringValue: 'Active'}, meal_chosen: {stringValue: 'Lunch'}}
  for (const day of ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']) {
    prefs[day + '_m1_count'] = {integerValue: day === 'monday' ? '1' : '0'}
  }
  prefs.monday_m1_chosen = {stringValue: 'Veg'}
  const fields = {day: {stringValue: 'Monday'}, mealType: {stringValue: 'Lunch'}, dishName: {stringValue: 'Tofu/Chicken bowl'}}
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
    expect(JSON.parse(values.get('week.json')!).weekStart).toBe('2026-12-14')
    const displayTime = new Date('2026-12-14T10:00:00Z')
    const current = menuPage(await currentWeek(env.MENU_KV, displayTime), displayTime)
    expect(current).toContain('Tofu bowl')
    expect(current).not.toContain('>Dinner</span>')
    const page = await send('/history/2026-12-14')
    expect(await page.text()).toContain('Tofu bowl')
    expect(page.headers.get('Referrer-Policy')).toBe('no-referrer')
  } finally {
    upstream.mockRestore()
  }
})

test('rollover preserves the previous week on failure and reconciles it independently through Monday', async () => {
  const {store, values} = bindings()
  const previous = '2026-12-07'
  const next = '2026-12-14'
  const first = new Date('2026-12-13T15:30:00Z')
  const legacy = JSON.stringify(snapshot(previous, new Date('2026-12-09T12:00:00Z'), 'Original'))
  values.set('week.json', legacy)
  await expect(refresh(store, {}, first, async () => { throw new Error('Account unavailable') }))
    .rejects.toThrow('Weekly menu refresh failed')
  expect(values.get('weeks/' + previous + '.json')).toBe(legacy)
  expect(values.get('week.json')).toBe(legacy)

  const second = new Date('2026-12-13T15:45:00Z')
  await refresh(store, {}, second, async (start, now, _, prior) => {
    if (start === previous) expect(prior?.days[5].meals[0].dish).toBe('Original')
    return snapshot(start, now, start === next ? 'Upcoming' : 'Confirmed')
  })
  const archived = values.get('weeks/' + previous + '.json')!
  expect(JSON.parse(archived).days[5].meals[0].dish).toBe('Confirmed')
  expect(JSON.parse(archived).days[0].meals[0].dish).toBe('Original')
  expect(values.get('week.json')).toBe(values.get('weeks/' + next + '.json'))

  const afterGrace = new Date('2026-12-15T00:00:00Z')
  await refresh(store, {}, afterGrace, async (start, now, _, prior) => {
    expect(start).toBe(next)
    expect(prior?.days[0].meals[0].dish).toBe('Upcoming')
    return snapshot(start, now, 'Changed')
  })
  expect(values.get('weeks/' + previous + '.json')).toBe(archived)
  expect(JSON.parse(values.get('week.json')!).days[0].meals[0].dish).toBe('Changed')
})

test('the saved current date survives a failed compatibility-pointer write and is readable without a share link', async () => {
  const {store, values, send} = bindings()
  const now = new Date('2020-03-18T12:00:00Z')
  const put = store.put
  store.put = async (key, value) => {
    if (key === 'week.json') throw new Error('Write interrupted')
    await put(key, value)
  }
  await expect(refresh(store, {}, now, async (start, at) => snapshot(start, at, 'Bean curry')))
    .rejects.toThrow('Weekly menu refresh failed')
  expect(values.has('week.json')).toBe(false)
  expect(await (await send('/')).text()).toContain('Bean curry')
  expect(await (await send('/history/2020-03-16')).text()).toContain('Bean curry')
})

test('public history is paginated, sorted by saved date and deduplicated with the legacy week', async () => {
  const {store, values, send} = bindings()
  const monday = '2020-01-06'
  values.set('week.json', JSON.stringify(snapshot(monday, new Date('2020-01-07Z'), 'Legacy dish')))
  const empty = snapshot('2020-01-13', new Date('2020-01-13Z'), 'Example')
  for (const day of empty.days) day.meals[0].dish = null
  values.set('weeks/2020-01-13.json', JSON.stringify(empty))
  const observed: (string | undefined)[] = []
  store.list = async ({prefix, cursor, limit}) => {
    if (prefix.startsWith('confirmations/')) return {keys: [], list_complete: true}
    expect(prefix).toBe('weeks/')
    expect(limit).toBeLessThanOrEqual(1000)
    observed.push(cursor)
    if (!cursor) return {keys: [], list_complete: false, cursor: 'page2'}
    return {keys: ['2020-01-06', '2020-01-13','invalid'].map(date => ({name: 'weeks/' + date + '.json'})), list_complete: true}
  }
  expect(await listWeeks(store)).toEqual([monday])
  expect((await send('/history/2020-01-13')).status).toBe(404)
  expect(observed).toEqual([undefined, 'page2'])
  expect(await (await send('/history')).text()).toContain('/history/' + monday)
  expect(await (await send('/history/' + monday)).text()).toContain('Legacy dish')
  expect((await send('/history/2020-01-20', 'HEAD')).status).toBe(404)
})

test('share links strip tokens on redirect, raw storage and writes stay unreachable', async () => {
  const {env, send} = bindings()
  const old = await send('/s/' + env.COACH_TOKEN + '?ref=fixture')
  expect(old.status).toBe(302)
  expect(old.headers.get('Location')).toBe('/')
  expect(old.headers.get('Cache-Control')).toBe('private, no-store')
  expect(old.headers.get('Referrer-Policy')).toBe('no-referrer')
  expect(await old.text()).toBe('')
  for (const path of ['/s/wrong', '/week.json', '/weeks/2020-01-06.json', '/refresh']) {
    expect((await send(path)).status).toBe(404)
  }
  for (const path of ['/', '/history', '/history/2020-01-06', '/s/' + env.COACH_TOKEN]) {
    expect((await send(path, 'POST')).status).toBe(404)
  }
  expect((await send('/', 'HEAD')).status).toBe(200)
  expect(await (await send('/history', 'HEAD')).text()).toBe('')
  expect(await (await send('/menu.css?v=1')).text()).toBe('/menu.css')
  expect(await (await send('/favicon.svg')).text()).toBe('/favicon.svg')
})

test('Thursday dinner corrections survive a refresh and can be restored without changing lunch', async () => {
  const {store, values, send} = bindings()
  const start = '2026-12-07'
  const now = new Date('2026-12-10T13:00:00Z')
  const update = {date: '2026-12-10', slot: 'Dinner', status: 'cancelled'} as const
  const key = correctionKey(update)
  const week = snapshot(start, now, 'Lunch dish')
  week.days[3].meals.push({slot: 'Dinner', dish: 'Dinner dish', status: 'scheduled', statusSource: 'kenko'})
  values.set('weeks/' + start + '.json', JSON.stringify(week))
  values.set(key, JSON.stringify(update))

  expect((await currentWeek(store, now))?.days[3].meals).toEqual([
    {slot: 'Lunch', dish: 'Lunch dish'},
    {slot: 'Dinner', dish: 'Dinner dish', status: 'cancelled', statusSource: 'owner'},
  ])
  const next = new Date(+now + 900_000)
  await refresh(store, {}, next, async () => ({...week, updatedAt: next.toISOString()}))
  expect(await (await send('/history/' + start)).text()).toContain('Cancelled · Owner reported')
  values.set(key, JSON.stringify({...update, status: 'scheduled'}))
  expect((await savedWeek(store, start))?.days[3].meals[1].status).toBe('scheduled')
  expect(JSON.parse(values.get('weeks/' + start + '.json')!).days[3].meals[1].statusSource).toBe('kenko')
})
