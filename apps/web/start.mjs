import {fileURLToPath} from 'node:url'

process.env.WEEK_FILE ??= fileURLToPath(new URL('../../private/week.json', import.meta.url))
process.env.HOSTNAME ??= '127.0.0.1'
await import('./.next/standalone/apps/web/server.js')
