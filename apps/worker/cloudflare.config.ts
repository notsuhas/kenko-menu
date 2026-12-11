import {existsSync} from 'node:fs'
import {loadEnvFile} from 'node:process'
import {bindings, defineConfig, triggers} from 'cf/config'

const settings = new URL('../../.env', import.meta.url)
if (existsSync(settings)) loadEnvFile(settings)

const domain = process.env.MENU_DOMAIN?.trim()
const namespaceId = process.env.MENU_KV_ID?.trim()

export default defineConfig({
  worker: {
    name: process.env.MENU_WORKER_NAME || 'kenko-menu',
    entrypoint: './src/index.ts',
    compatibilityDate: '2026-11-01',
    compatibilityFlags: ['nodejs_compat'],
    ...(domain && {domains: [domain]}),
    workersDev: !domain,
    previewUrls: false,
    observability: {enabled: false, logs: {enabled: false, invocationLogs: false}},
    env: {
      ASSETS: bindings.assets(),
      MENU_KV: bindings.kv(namespaceId ? {id: namespaceId} : {}),
      ...(process.env.MENU_LEGACY_LINKS === 'true' && {COACH_TOKEN: bindings.secret()}),
      KENKO_EMAIL: bindings.secret(),
      KENKO_PASSWORD: bindings.secret(),
      FIREBASE_API_KEY: bindings.secret(),
    },
    triggers: [triggers.scheduled({schedule: '30 1-23/2 * * *'})],
  },
})
