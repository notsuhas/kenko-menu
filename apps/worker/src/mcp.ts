import {createMcpHandler, McpServer} from '@modelcontextprotocol/server'
import type {DrizzleD1Database} from 'drizzle-orm/d1'
import {z} from 'zod'
import {currentWeek, listWeeks, savedWeek} from './ledger.ts'

function result(value: unknown) {
  return {content: [{type: 'text' as const, text: JSON.stringify(value)}]}
}

export function mealMcp(request: Request, store: DrizzleD1Database) {
  const origin = request.headers.get('Origin')
  if (origin && origin !== new URL(request.url).origin) return new Response('Forbidden origin', {status: 403})

  const handler = createMcpHandler(() => {
    const server = new McpServer({name: 'kenko-menu', version: '1.0.0'})
    const annotations = {readOnlyHint: true, openWorldHint: false}
    server.registerTool('get_current_week', {
      description: 'Read the published six-day menu with Kenko nutrition per serving or standard box when available. Meals without a status are regular-plan predictions.',
      annotations,
    }, async () => result(await currentWeek(store, new Date())))
    server.registerTool('list_weeks', {
      description: 'List saved weeks by Monday date, newest first.',
      annotations,
    }, async () => result(await listWeeks(store)))
    server.registerTool('get_saved_week', {
      description: 'Read saved dishes, statuses and recorded serving nutrition. Missing nutrition is unknown.',
      inputSchema: z.object({weekStart: z.iso.date().refine(date => new Date(date).getUTCDay() === 1, 'Expected a Monday')}),
      annotations,
    }, async ({weekStart}) => {
      const week = await savedWeek(store, weekStart)
      if (!week) return {isError: true, content: [{type: 'text', text: 'No saved menu for this week.'}]}
      return result({...week, days: week.days.map(day => ({...day, meals: day.meals.filter(meal => meal.dish)}))})
    })
    return server
  }, {maxRequestBodySize: 16 * 1024})
  return handler.fetch(request)
}
