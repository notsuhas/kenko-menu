# Kenko meal journal

A public, read-only journal for one Kenko subscriber. Share the link to show your Monday–Saturday meals, photos and saved menus. Lunch-only, dinner-only and combined plans are supported. The refresh runs on Cloudflare while your phone is offline.

## Deploy your journal

You need a Cloudflare account with Workers enabled, your Kenko login and Kenko’s Firebase client API key. Ask the subscriber sharing this project for the client key. Give each subscriber their own Worker and D1 database.

1. Install Bun 1.4.4 and Node.js 22.23.0 or later in the Node 22 series. If you use nvm, run `nvm install` in the cloned repository to select the pinned Node version. Run the remaining commands from the repository root.

   ```sh
   bun install --frozen-lockfile
   bunx --no-install cf auth login
   bunx --no-install cf d1 create --name kenko-journal
   cp .env.kenko.example .env.kenko
   ```

2. Copy the database UUID from the create command into a new file named `.env` at the repository root.

   ```dotenv
   MENU_DB_ID=<database-uuid>
   ```

   Set `MENU_WORKER_NAME` in the same file if you want another name for the Worker. It defaults to `kenko-menu`. Set `MENU_DOMAIN` to serve a custom hostname on a Cloudflare zone you own. Without a custom domain, the Worker uses your Workers subdomain.

3. Fill in `KENKO_EMAIL`, `KENKO_PASSWORD` and `FIREBASE_API_KEY` in `.env.kenko`. Git ignores both environment files. Create the tables and deploy from the repository root.

   ```sh
   bun run db:migrate
   bun run deploy --secrets-file ../../.env.kenko
   ```

   The Worker deploy command runs inside `apps/worker`. Cloudflare stores the three credentials as Worker secrets and installs the cron. Open the URL printed by the CLI. The first successful refresh populates the journal. The footer shows the last update in India time. [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)

4. To update the site, pull the new code, install its dependencies, run `bun run db:migrate` to apply pending migrations, then run `bun run deploy`. Supply the secrets file again when changing a credential.

## How it works

One Cloudflare Worker serves Svelte-rendered pages styled with Tailwind CSS through Hono, exposes the read-only MCP endpoint and runs the scheduled refresh. Every two hours, on odd-numbered hours in India, it reads your meal preferences and matching Kenko menu rows. The Sunday 9 p.m. refresh publishes the coming week. The regular menu rotates every four weeks from Monday, 19 January 2026.

Drizzle saves one snapshot per Monday in D1’s `weeks` table. Opening a page reads the database. A failed refresh leaves the saved menu available. History includes meals with a recorded dish name.

A regular-plan entry is a prediction. A dated order or owner confirmation can supply a more specific status. During an active pause, the refresh suppresses projected meals and keeps past records. It checks for resumption every two hours. The integration can read the current subscription status. Automatic per-meal cancellation updates and advance pause dates are unavailable.

To record a status you have confirmed, run `bun run record -- YYYY-MM-DD Dinner cancelled` from the repository root using your authenticated Cloudflare CLI session. This writes a dated lunch or dinner entry to the `corrections` table. The website and MCP apply it at read time. Your Kenko order is unaffected.

Kenko’s per-serving or standard-box nutrition is saved with each dish when available for the selected vegetarian or non-vegetarian meal. The website and MCP report energy in kcal and nutrients in grams. Missing nutrition is unknown.

## MCP

Add `https://<your-worker-host>/mcp` as a remote Streamable HTTP server. Clients can call `get_current_week`, `list_weeks` and `get_saved_week`. The last tool takes a Monday date in `YYYY-MM-DD` format. The public endpoint serves the same meals as the journal and requires no credentials.

## Development

Install dependencies as above. Set `MENU_DB_ID` in your local `.env`. Run `bun run db:migrate:local` to prepare the simulated database. Start `bun run dev` to watch the Svelte templates and Worker source. Use `bun run test` for the suite and `bun run build` for the production bundle. After modifying the Drizzle schema, generate the next migration with `cd apps/worker && bunx --no-install drizzle-kit generate`.

## License

The software is MIT licensed. Kenko supplies the meal content and photos. [License](LICENSE)
