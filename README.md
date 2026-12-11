# Kenko meal journal

A public, read-only meal journal for one Kenko subscriber. It shows the subscriber’s Monday–Saturday meals, photos and saved weeks. Lunch-only, dinner-only and combined plans are supported. Cloudflare runs the site and refreshes it while your phone is offline.

## Deploy your journal

Use a Cloudflare account with a Workers subdomain enabled, your Kenko email and password, and Kenko’s Firebase client API key. The key belongs to the Kenko app and is shared across subscribers. Ask the person sharing this repo for it. Use a separate Worker and KV namespace per subscriber.

1. Clone the repository. Install Bun 1.4.4 and Node.js 22.22.1 or later in the Node 22 series. From the repository root, run:

   ```sh
   bun install --frozen-lockfile
   bunx --no-install cf auth login
   cp .env.kenko.example .env.kenko
   ```

2. Open `.env.kenko` locally. Fill in `KENKO_EMAIL`, `KENKO_PASSWORD` and `FIREBASE_API_KEY`. This file is ignored by Git. For example, enclose a password containing spaces or a `#` in quotes.

3. Deploy from the repository root:

   ```sh
   bun run deploy --secrets-file ../../.env.kenko
   ```

   The deploy command runs inside `apps/worker`, so the secrets path points back to the repository root. Cloudflare stores those values as Worker secrets. The default Worker name is `kenko-menu`. The deploy provisions its `MENU_KV` storage and installs the two-hour cron. Open the URL printed by the CLI. The first successful scheduled refresh populates the menu. A new cron can take up to 15 minutes to propagate before the next scheduled tick. [KV provisioning](https://developers.cloudflare.com/kv/concepts/kv-namespaces/) · [Cron triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)

4. Open the menu and check that your meals appear. The footer shows the latest menu update in India time. If the menu stays empty, check the Worker’s scheduled invocations, its three secret names and the `MENU_KV` binding in Cloudflare. Rerun the same deploy command after correcting a secret. For code-only updates, run `bun run deploy`.

## Optional deployment settings

Set these in a Git-ignored `.env` in the repository root or export them in the shell before running `bun run deploy`. They configure the deployment itself.

| Variable | When to set it |
| --- | --- |
| `MENU_WORKER_NAME` | Choose an unused Worker name when deploying a second journal in the same Cloudflare account. Keep the name on subsequent deploys. |
| `MENU_DOMAIN` | Set a hostname such as `meals.example.com` on a zone in your Cloudflare account. The Worker then serves that domain and disables its `workers.dev` address. |
| `MENU_KV_ID` | Reuse an existing meal archive by setting its namespace ID before deployment. A new journal can leave this unset. |
| `MENU_LEGACY_LINKS` | Set to `true` only for an existing deployment that uses the old `COACH_TOKEN` redirect. Supply that secret when migrating. |

## What the journal knows

The Cloudflare Worker reads the subscriber’s meal preferences and Kenko’s matching menu rows every two hours, on odd-numbered hours in India (1 a.m., 3 a.m., and so on). The Sunday 9 p.m. refresh publishes the coming week. The regular menu rotates every four weeks from Monday, 19 January 2026.

A regular menu entry is a plan. A past order or owner confirmation can supply a delivery, cancellation, or other status. While Kenko reports the subscription as paused, the refresh suppresses regular meals and checks for resumption every two hours. Future pause dates are unavailable from the account status alone. Kenko’s separate per-date cancellation feed is unavailable to this integration. Changing an entry in the journal records the owner’s report and leaves the Kenko order alone. The app’s cancellation deadline is 6 p.m. IST on the calendar day before the meal.

Each successful refresh writes the menu to Workers KV under its Monday date and replaces the current-week copy. Page visits read these saved menus. Owner confirmations are stored separately and applied when the page is served. History shows weeks, days and meals with a recorded dish name. The website is public and read-only.

## Connect an MCP client

Add `https://<your-worker-host>/mcp` as a remote Streamable HTTP server in your MCP client. The public endpoint reads the same saved menus as the website. It requires no Kenko credentials. Use `get_current_week` for the published menu, `list_weeks` for available Mondays, and `get_saved_week` with a `weekStart` date such as `2026-12-07` for history. A regular-plan meal has no confirmed delivery status.

## Development

Use Bun from the repository root. Run `bun install --frozen-lockfile`, `bun test`, and `bun run build`. Run `bun run start` for the local Next.js viewer. It reads `private/week.json` and dated JSON files from `private/history/`. Set an absolute `WEEK_FILE` to choose a different directory.

`apps/worker` serves the production site and runs the scheduled refresh. `apps/sync` holds local sync and owner commands. `packages/core` owns the date, menu, snapshot and presentation rules used by both the Worker and Next.js. Tests live beside their domain in `__tests__`.

For a local menu refresh, run `bun apps/sync/src/main.ts` with `KENKO_EMAIL`, `KENKO_PASSWORD`, `FIREBASE_API_KEY` and `WEEK_FILE`. The job saves dated snapshots and preserves verified history across regular menu updates.

To record a confirmed change, set `MENU_KV_ID` to the namespace ID shown for the Worker’s `MENU_KV` binding. Use an authenticated Cloudflare CLI session and run `bun run record -- YYYY-MM-DD Dinner cancelled`. Lunch and dinner are independent. Correcting a record after the cutoff does not change a delivery.

## License

The journal software is MIT licensed. Kenko supplies the meal content and photos. [License](LICENSE)
