import {integer, primaryKey, sqliteTable, text} from 'drizzle-orm/sqlite-core'
import type {ICorrection, IWeek} from '@kenko-menu/core'

export const weeks = sqliteTable('weeks', {
  start: text('start').primaryKey(),
  updatedAt: integer('updated_at').notNull(),
  named: integer('named', {mode: 'boolean'}).notNull(),
  snapshot: text('snapshot', {mode: 'json'}).$type<IWeek>().notNull(),
})

export const corrections = sqliteTable('corrections', {
  date: text('date').notNull(),
  slot: text('slot').$type<ICorrection['slot']>().notNull(),
  status: text('status').$type<ICorrection['status']>().notNull(),
}, table => [primaryKey({columns: [table.date, table.slot]})])
