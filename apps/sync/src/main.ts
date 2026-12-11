import {mkdir, readFile, rename, writeFile, rm} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {dirname, isAbsolute, join} from 'node:path'
import {calendar, parseWeek, type IWeek} from '@kenko-menu/core'
import {loadWeek} from '@kenko-menu/core/kenko'

async function writeSnapshot(path: string, week: IWeek) {
  const temporary = path + '.' + randomUUID()
  try {
    await writeFile(temporary, JSON.stringify(week) + '\n', {mode: 0o600, flag: 'wx'})
    await rename(temporary, path)
  } finally {
    await rm(temporary, {force: true})
  }
}

async function readSnapshot(path: string) {
  try {
    const snapshot = parseWeek(JSON.parse(await readFile(path, 'utf8')))
    if (!snapshot) throw new Error('Invalid local snapshot')
    return snapshot
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

async function synchronize() {
  const path = process.env.WEEK_FILE
  if (!path || !isAbsolute(path)) throw new Error('WEEK_FILE must be an absolute path')
  const history = join(dirname(path), 'history')
  await mkdir(history, {recursive: true, mode: 0o700})
  const now = new Date()
  const {expectedWeekStart: start} = calendar(now)
  const pointer = await readSnapshot(path)
  if (pointer && pointer.weekStart > start) throw new Error('Local snapshot is newer than target week')
  if (pointer && pointer.weekStart < start) {
    const older = join(history, pointer.weekStart+'.json')
    if (!await readSnapshot(older)) await writeSnapshot(older, pointer)
  }
  const existing = await readSnapshot(join(history, start+'.json')) ?? pointer
  const {KENKO_EMAIL, KENKO_PASSWORD, FIREBASE_API_KEY} = process.env
  const week = parseWeek(await loadWeek(start, now, {KENKO_EMAIL, KENKO_PASSWORD, FIREBASE_API_KEY}, existing))
  if (!week) throw new Error('Invalid weekly menu')

  await writeSnapshot(join(history, start+'.json'), week)
  await writeSnapshot(path, week)
  console.log('Saved menu for ' + start)
}

synchronize().catch(error => {
  console.error(error instanceof Error && error.name === 'Error' ? error.message : 'Unable to read or validate menu')
  process.exitCode = 1
})
