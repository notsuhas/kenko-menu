import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {calendar, correctionKey, parseCorrection, parseWeek} from '@kenko-menu/core'

async function kv(args: string[]) {
  const cwd = fileURLToPath(new URL('../../worker/', import.meta.url))
  const cf = path.resolve(cwd, '../../node_modules/.bin/cf')
  const child = Bun.spawn([cf, 'kv', 'bulk', ...args], {cwd, stdout: 'pipe', stderr: 'inherit'})
  const output = await new Response(child.stdout).text()
  if (await child.exited !== 0) throw new Error('Cloudflare KV request failed.')
  return JSON.parse(output)
}

async function record() {
  const args = process.argv.slice(2)
  if (args[0] === '--') args.shift()
  const [date, slot, status] = args
  const item = parseCorrection({date, slot, status})
  if (!item || args.length !== 3) {
    throw new Error('Usage: bun run record -- YYYY-MM-DD Lunch|Dinner cancelled|scheduled|packed|delivered|paused')
  }

  const namespace = process.env.MENU_KV_ID?.trim()
  if (!namespace) throw new Error('Set MENU_KV_ID to the ID of the deployed MENU_KV binding.')
  const {monday} = calendar(new Date(item.date))
  const keys = ['weeks/' + monday + '.json', 'week.json']
  const result = await kv(['get', namespace, '--type', 'text', '--keys', ...keys])
  const exists = keys.some(key => {
    const raw = result.values?.[key]
    if (typeof raw !== 'string') return false
    try {
      return parseWeek(JSON.parse(raw))?.weekStart === monday
    } catch {
      return false
    }
  })
  if (!exists) {
    throw new Error('No saved menu exists for the week of ' + monday + '.')
  }

  const entry = {key: correctionKey(item), value: JSON.stringify(item)}
  const saved = await kv(['update', namespace, '--body', JSON.stringify([entry])])
  if (saved.successful_key_count !== 1) throw new Error('Cloudflare did not confirm the correction.')
  console.log('Recorded ' + item.date + ' ' + item.slot + ' as ' + item.status + '.')
}

record().catch(error => {
  console.error(error instanceof SyntaxError ? 'Unexpected Cloudflare response.' : error.message)
  process.exitCode = 1
})
