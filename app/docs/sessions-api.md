# Sessions API Documentation

Route: `app/api/sessions/[deploymentId]/[id]/route.ts` → `/api/sessions/:deploymentId/:id`

Backs passenger Wi-Fi/session state (captive-portal status + resumable playback position). Delegates to [`sessionState.svc.ts`](./session-state-service.md).

## `GET /api/sessions/:deploymentId/:id`

Fetches the session for user `:id` on deployment (aircraft) `:deploymentId`.

- Builds a `DataContext` via `getDataContext(request, undefined, "userSessions")` — defaults the collection to `userSessions` if not overridden.
- Returns `404` if no session exists, `400` if the data context is invalid (bad store/database/collection).

## `PATCH /api/sessions/:deploymentId/:id`

Updates either the playback position or the Wi-Fi status of a session. Body must contain **one** of:

- `{ movieId: string, positionSeconds: number }` → calls `updatePlaybackPosition`.
- `{ wifiStatus: string }` → calls `updateSessionWifiStatus`.

Returns `400` if neither shape is present, or if the data context is invalid.

## Choosing a database

Both handlers call `getDataContext(request, body, "userSessions")`, so the default collection is always `userSessions`. Store and database still follow the normal resolution order (see [data-context.md](./data-context.md)):

```ts
fetch(`/api/sessions/${deploymentId}/${userId}`, {
  headers: {
    "x-data-store": "cosmos",
    "x-data-database": "EntertainmentSystemDB",
  },
});
```

In the app, [`SessionContext.tsx`](../ui/SessionContext.tsx) always sends `X-Data-Database: EntertainmentSystemDB` and picks `X-Data-Store` from `useDatabaseSelection()` (the global Mongo/Cosmos toggle).
