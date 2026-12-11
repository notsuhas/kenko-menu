# Working on the meal journal

Keep account reads and public meal types in `packages/core`. The request handlers in `apps/worker` and `apps/web` adapt that code to their runtimes. Use a dated order or an owner confirmation before assigning a delivery or cancellation status. Keep menu predictions visibly separate from confirmed orders.

Keep tests beside the relevant implementation in `__tests__`. Pass time into calendar and menu logic. Run `bun test`, `bun run build` and the Worker build before publishing. Keep credentials, raw account records and local snapshots out of Git.
