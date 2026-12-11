import type {IKenkoConfig} from '@kenko-menu/core/kenko'
import {hasAccess, headers, menuPage} from '@kenko-menu/core/viewer'
import {currentWeek, listWeeks, refresh, savedWeek, type IMenuStore} from './ledger.ts'

import {mealMcp} from './mcp.ts'

interface IBindings extends IKenkoConfig {
  COACH_TOKEN?: string
  MENU_KV: IMenuStore
  ASSETS: {fetch(request: Request): Promise<Response>}
}

const assets = new Set(['/menu.css', '/favicon.ico', '/favicon.svg', '/apple-touch-icon.png'])

function missing(head: boolean) {
  return new Response(head ? null : 'Page not found', {status: 404, headers})
}

export default {
  async fetch(request: Request, env: IBindings) {
    const path = new URL(request.url).pathname
    if (path === '/mcp') return mealMcp(request, env.MENU_KV)

    const head = request.method === 'HEAD'
    if (request.method !== 'GET' && !head) return missing(false)

    if (assets.has(path)) return env.ASSETS.fetch(request)

    const share = /^\/s\/([A-Za-z0-9_-]+)$/.exec(path)
    if (share && hasAccess(share[1], env.COACH_TOKEN)) {
      return new Response(null, {status: 302, headers: {...headers, 'Cache-Control': 'private, no-store', Location: '/'}})
    }

    const now = new Date()
    const pageHeaders = {...headers, 'Content-Type': 'text/html; charset=utf-8'}
    if (path === '/') {
      return new Response(head ? null : menuPage(await currentWeek(env.MENU_KV, now), now), {headers: pageHeaders})
    }
    if (path === '/history') {
      const body = head ? null : menuPage(null, now, {history: true, weeks: await listWeeks(env.MENU_KV)})
      return new Response(body, {headers: pageHeaders})
    }

    const archive = /^\/history\/(\d{4}-\d{2}-\d{2})$/.exec(path)
    if (!archive) return missing(head)
    const week = await savedWeek(env.MENU_KV, archive[1])
    if (!week) return missing(head)

    return new Response(head ? null : menuPage(week, now, {archived: true}), {headers: pageHeaders})
  },

  async scheduled(event: {scheduledTime: number}, env: IBindings) {
    await refresh(env.MENU_KV, env, new Date(event.scheduledTime))
  },
}
