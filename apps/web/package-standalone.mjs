import {cp} from 'node:fs/promises'

const output = new URL('./.next/standalone/apps/web/', import.meta.url)
await cp(new URL('./public/', import.meta.url), new URL('public/', output), {recursive: true})
await cp(new URL('./.next/static/', import.meta.url), new URL('.next/static/', output), {recursive: true})
