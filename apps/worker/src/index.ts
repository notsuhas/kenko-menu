import {Hono} from 'hono'
import {cache} from 'hono/cache'
import {mealPhotoPath} from '@kenko-menu/core'
import {drizzle} from 'drizzle-orm/d1'
import type {IKenkoConfig} from '@kenko-menu/core/kenko'
import {headers, menuPage} from '@kenko-menu/core/viewer'
import {currentWeek, listWeeks, rawSavedWeek, refresh, savedWeek} from './ledger.ts'
import {mealMcp} from './mcp.ts'

interface IBindings extends IKenkoConfig {
  MENU_DB: D1Database
  ASSETS: {fetch(request: Request): Promise<Response>}
}

const app = new Hono<{Bindings: IBindings}>()
app.all('/mcp', c => mealMcp(c.req.raw, drizzle(c.env.MENU_DB)))
app.on('GET', ['/menu.css', '/day-navigation.js', '/copy-meal.js', '/meal-journal.png', '/favicon.ico', '/favicon.svg', '/apple-touch-icon.png'], c => c.env.ASSETS.fetch(c.req.raw))

app.get('/photos/:week/*', cache({cacheName: 'meal-photos'}), async c => {
  const start = c.req.param('week')
  const week = await rawSavedWeek(drizzle(c.env.MENU_DB), start)
  const path = new URL(c.req.url).pathname
  const meal = week?.days.flatMap(day => day.meals).find(meal => mealPhotoPath(start, meal.image) === path)
  if (!meal?.image) return c.notFound()

  const photo = await fetch(meal.image, {redirect: 'manual'})
  const type = photo.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
  if (photo.status !== 200 || !type || !['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'].includes(type)) {
    await photo.body?.cancel()
    return c.text('Photo unavailable', 502, {'Cache-Control': 'no-store'})
  }
  return new Response(photo.body, {headers: {
    'Content-Type': type,
    'Cache-Control': 'public, max-age=604800',
    'X-Content-Type-Options': 'nosniff',
  }})
})

app.get('/', async c => {
  const now = new Date()
  return c.html(menuPage(await currentWeek(drizzle(c.env.MENU_DB), now), now, new URL(c.req.url)), 200, headers)
})
app.get('/history', async c => {
  const weeks = await listWeeks(drizzle(c.env.MENU_DB))
  return c.html(menuPage(null, new Date(), new URL(c.req.url), {history: true, weeks}), 200, headers)
})
app.get('/history/:week', async c => {
  const week = await savedWeek(drizzle(c.env.MENU_DB), c.req.param('week'))
  return week ? c.html(menuPage(week, new Date(), new URL(c.req.url), {archived: true}), 200, headers) : c.notFound()
})
app.notFound(c => c.text('Page not found', 404, headers))

export default {
  fetch: app.fetch,
  async scheduled(event: {scheduledTime: number}, env: IBindings) {
    await refresh(drizzle(env.MENU_DB), env, new Date(event.scheduledTime))
  },
}
