import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {parseWeek} from '@kenko-menu/core'

export async function loadWeek() {
  const standaloneRoot = path.resolve(path.dirname(process.argv[1]), '..', '..')
  const filename = process.env.WEEK_FILE ?? path.join(standaloneRoot, 'private', 'week.json')
  if (!path.isAbsolute(filename)) return null

  try {
    return parseWeek(JSON.parse(await readFile(/* turbopackIgnore: true */ filename, 'utf8')))
  } catch {
    return null
  }
}
