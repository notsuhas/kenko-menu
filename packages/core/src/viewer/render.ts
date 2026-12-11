import {render} from 'svelte/server'
import type {IWeek} from '../menu/week.ts'
import Journal from './Journal.svelte'

interface IOptions {
  weeks?: string[]
  history?: boolean
  archived?: boolean
}

export function menuPage(week: IWeek | null, now: Date, url: URL, options: IOptions = {}) {
  const {head, body} = render(Journal, {props: {week, now, url, ...options}})
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">${head}</head><body>${body}</body></html>`
}
