import {fileURLToPath} from 'node:url'

const workspaceRoot = fileURLToPath(new URL('../../', import.meta.url))
process.env.WEEK_FILE ??= fileURLToPath(new URL('../../private/week.json', import.meta.url))

export default {
  output: 'standalone',
  outputFileTracingRoot: workspaceRoot,
  outputFileTracingExcludes: {'/*': ['../../private/**', '**/.env*']},
  transpilePackages: ['@kenko-menu/core'],
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        {key: 'Referrer-Policy', value: 'no-referrer'},
        {key: 'X-Content-Type-Options', value: 'nosniff'},
      ],
    }]
  },
}
