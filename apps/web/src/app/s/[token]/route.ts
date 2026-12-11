import {hasAccess, headers} from '@kenko-menu/core/viewer'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, context: RouteContext<'/s/[token]'>) {
  const {token} = await context.params
  const privateHeaders = {...headers, 'Cache-Control': 'private, no-store'}
  if (!hasAccess(token, process.env.COACH_TOKEN)) return new Response('Page not found', {status: 404, headers: privateHeaders})

  return new Response(null, {status: 302, headers: {...privateHeaders, Location: '/'}})
}
