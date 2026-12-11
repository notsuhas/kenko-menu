import {readFile, readdir} from 'node:fs/promises'
import path from 'node:path'
import {hasNamedMeals, parseWeek} from '@kenko-menu/core'
import {headers, menuPage} from '@kenko-menu/core/viewer'
import {loadWeek} from '../server/snapshot.ts'

function historyDir() {
  const fallback = path.resolve(path.dirname(process.argv[1]), '../..', 'private', 'week.json')
  const filename = process.env.WEEK_FILE ?? fallback

  return path.isAbsolute(filename) ? path.join(path.dirname(filename), 'history') : null
}

function html(body: string, status = 200) {
  return new Response(body, {status, headers: {...headers, 'Content-Type': 'text/html; charset=utf-8'}})
}

export async function currentPage() {
  return html(menuPage(await loadWeek(), new Date()))
}

async function archivedWeek(key: string, current: Awaited<ReturnType<typeof loadWeek>>, dir: string | null) {
  if (current?.weekStart === key) return current
  if (!dir) return null
  try {
    const filename = path.join(dir, key + '.json')
    const stored = parseWeek(JSON.parse(await readFile(/* turbopackIgnore: true */ filename, 'utf8')))
    return stored?.weekStart === key ? stored : null
  } catch {
    return null
  }
}

export async function historyPage() {
  const current = await loadWeek()
  const dir = historyDir()
  const entries = dir ? await readdir(dir, {withFileTypes: true}).catch(() => []) : []
  const keys = new Set(entries.filter(entry => entry.isFile() && /^\d{4}-\d{2}-\d{2}\.json$/.test(entry.name))
    .map(entry => entry.name.slice(0, 10)))
  if (current) keys.add(current.weekStart)
  const saved = await Promise.all([...keys].map(key => archivedWeek(key, current, dir)))
  const weeks = saved.filter(hasNamedMeals).map(week => week.weekStart)

  return html(menuPage(null, new Date(), {history: true, weeks}))
}

export async function archivePage(key: string) {
  const now = new Date()
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(key)
  const week = valid ? await archivedWeek(key, await loadWeek(), historyDir()) : null
  return hasNamedMeals(week) ? html(menuPage(week, now, {archived: true}))
    : html(menuPage(null, now, {archived: true}), 404)
}
