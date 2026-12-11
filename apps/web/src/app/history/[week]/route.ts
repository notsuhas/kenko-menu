import {archivePage} from '../../journal.ts'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, context: RouteContext<'/history/[week]'>) {
  return archivePage((await context.params).week)
}
