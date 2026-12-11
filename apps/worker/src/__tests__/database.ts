import {afterAll, beforeAll, beforeEach} from 'bun:test'
import {readdir, readFile} from 'node:fs/promises'
import {drizzle} from 'drizzle-orm/d1'
import {Miniflare} from 'miniflare'
import {corrections, weeks} from '../schema.ts'

export function testDatabase() {
  const runtime = new Miniflare({workers: [{config: {
    name: 'journal-test',
    compatibilityDate: '2026-11-01',
    manifest: {mainModule: 'index.js', modules: {'index.js': {type: 'esm', contents: 'export default {}'}}},
    env: {MENU_DB: {type: 'd1', id: 'menu-test'}},
  }}]})
  const connection = runtime.getD1Database('MENU_DB').then(binding => ({binding, db: drizzle(binding)}))
  beforeAll(async () => {
    const {binding} = await connection
    const dir = new URL('../../migrations/', import.meta.url)
    for (const file of (await readdir(dir)).filter(name => name.endsWith('.sql')).sort()) {
      const sql = await readFile(new URL(file, dir), 'utf8')
      await binding.batch(sql.split('--> statement-breakpoint').map(stmt => binding.prepare(stmt.trim())))
    }
  })
  beforeEach(async () => {
    const {db} = await connection
    await db.batch([db.delete(corrections), db.delete(weeks)])
  })
  afterAll(() => runtime.dispose())
  return connection
}
