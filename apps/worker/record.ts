import {eq} from 'drizzle-orm'
import {drizzle} from 'drizzle-orm/sqlite-proxy'
import {calendar, parseCorrection} from '@kenko-menu/core'
import {corrections, weeks} from './src/schema.ts'

async function record() {
  const args = process.argv.slice(2)
  if (args[0] === '--') args.shift()
  const [date, slot, status] = args
  const item = parseCorrection({date, slot, status})
  if (!item || args.length !== 3) {
    throw new Error('Usage: bun run record -- YYYY-MM-DD Lunch|Dinner cancelled|scheduled|packed|delivered|paused')
  }

  const id = process.env.MENU_DB_ID?.trim()
  if (!id) throw new Error('Set MENU_DB_ID to the deployed meal database ID.')
  const db = drizzle(async (sql, params, method) => {
    const cf = new URL('../../node_modules/.bin/cf', import.meta.url)
    const child = Bun.spawn([Bun.fileURLToPath(cf), 'd1', 'raw', id, '--body', JSON.stringify({sql, params})], {
      stdout: 'pipe', stderr: 'inherit',
    })
    const output = await new Response(child.stdout).text()
    if (await child.exited !== 0) throw new Error('Cloudflare D1 request failed.')
    const [result] = JSON.parse(output)
    if (!result?.success) throw new Error('Cloudflare D1 did not confirm the query.')
    return {rows: method === 'get' ? result.results.rows[0] : result.results.rows}
  })

  const {monday} = calendar(new Date(item.date))
  const week = await db.select({start: weeks.start}).from(weeks).where(eq(weeks.start, monday)).get()
  if (!week) throw new Error('No saved menu exists for the week of ' + monday + '.')
  await db.insert(corrections).values(item).onConflictDoUpdate({
    target: [corrections.date, corrections.slot], set: {status: item.status},
  })
  console.log('Recorded ' + item.date + ' ' + item.slot + ' as ' + item.status + '.')
}

record().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
