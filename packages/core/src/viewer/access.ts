import {createHash, timingSafeEqual} from 'node:crypto'

function digest(value: string) {
  return createHash('sha256').update(value).digest()
}

export function hasAccess(token: string, expected: string | undefined) {

  return !!expected && /^[A-Za-z0-9_-]{32,}$/.test(expected)
    && timingSafeEqual(digest(expected), digest(token))
}
