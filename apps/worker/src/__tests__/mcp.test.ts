import {expect, test} from 'bun:test'
import {weekDates} from '@kenko-menu/core'
import {mealMcp} from '../mcp.ts'
import type {IMenuStore} from '../ledger.ts'

test('MCP exposes only public menu tools, applies saved corrections and rejects arbitrary keys', async () => {
  const monday = '2026-12-07'
  const date = monday
  const week = {weekStart: monday, updatedAt: date + 'T12:00:00Z',
    days: weekDates(monday).map(date => ({date, meals: [{slot: 'Lunch', dish: 'Rice bowl'}]}))}
  const entries = new Map([
    ['weeks/' + monday + '.json', JSON.stringify(week)],
    ['confirmations/' + monday + '/' + date + '/Lunch', JSON.stringify({date, slot: 'Lunch', status: 'cancelled'})],
  ])
  const store: IMenuStore = {
    async get(key) { return entries.get(key) ?? null },
    async list({prefix}) { return {keys: [...entries.keys()].filter(k => k.startsWith(prefix)).map(name => ({name})), list_complete: true} },
    async put() { throw new Error('MCP must only read') },
  }
  async function rpc(method: string, params: object = {}) {
    const request = new Request('https://example.test/mcp', {method: 'POST',
      headers: {'Content-Type': 'application/json', Accept: 'application/json, text/event-stream'},
      body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params})})
    const response = await mealMcp(request, store)
    expect(response.status).toBe(200)
    const body = await response.text()
    return JSON.parse(body.split('\n').find(line => line.startsWith('data: '))?.slice(6) ?? body)
  }
  const list = await rpc('tools/list')
  expect(list.result.tools.map((tool: {name: string}) => tool.name).sort()).toEqual(['get_current_week','get_saved_week','list_weeks'])
  const archive = await rpc('tools/call', {name: 'get_saved_week', arguments: {weekStart: monday}})
  expect(JSON.parse(archive.result.content[0].text).days[0].meals[0].status).toBe('cancelled')
  const bad = await rpc('tools/call', {name: 'get_saved_week', arguments: {weekStart: '../week.json'}})
  expect(Boolean(bad.error || bad.result?.isError)).toBe(true)
})
