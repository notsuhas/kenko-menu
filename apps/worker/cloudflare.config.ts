import {existsSync} from 'node:fs'
import {loadEnvFile} from 'node:process'
import {bindings, defineConfig, triggers} from 'cf/config'

const settings = new URL('../../.env', import.meta.url)
if (existsSync(settings)) loadEnvFile(settings)

const domain = process.env.MENU_DOMAIN?.trim()
const databaseId = process.env.MENU_DB_ID?.trim()

export default defineConfig({
  worker: {
    name: process.env.MENU_WORKER_NAME || 'kenko-menu',
    entrypoint: './src/index.ts',
    compatibilityDate: '2026-10-19',
    compatibilityFlags: ['nodejs_compat'],
    ...(domain && {domains: [domain]}),
    workersDev: !domain,
    previewUrls: false,
    observability: {enabled: false, logs: {enabled: false, invocationLogs: false}},
    env: {
      ASSETS: bindings.assets(),
      MENU_DB: bindings.d1(databaseId ? {id: databaseId} : {}),
      KENKO_EMAIL: bindings.secret(),
      KENKO_PASSWORD: bindings.secret(),
      FIREBASE_API_KEY: bindings.secret(),
    },
    triggers: [triggers.scheduled({schedule: '30 1-23/2 * * *'})],
  },
})
