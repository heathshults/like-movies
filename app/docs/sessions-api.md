# Sessions API Documentation

Route: `app/api/sessions/[deploymentId]/[id]/route.ts` → `/api/sessions/:deploymentId/:id`

Backs passenger Wi-Fi/session state (captive-portal status + resumable playback position). Delegates to [`sessionState.svc.ts`](./session-state-service.md).

**Sessions live only in Cosmos DB.** Every operation uses Cosmos whatever `x-data-store` says, and there is no Mongo fallback: if Cosmos is unavailable the request fails. (The Mongo/Cosmos toggle and fallback apply to the movie catalog.)

## `GET /api/sessions/:deploymentId/:id`

Fetches the session for user `:id` on deployment (aircraft) `:deploymentId`.

- Builds a `DataContext` via `getDataContext(request, undefined, "userSessions")` — defaults the collection to `userSessions` if not overridden.
- Returns `404` if no session exists, `400` if the data context is invalid (bad store/database/collection).

## `POST /api/sessions/:deploymentId/:id`

Establishes a session and is idempotent: `201` with the new session, or `200` with the existing one (nothing is changed). `:id` and `:deploymentId` must match `[A-Za-z0-9_-]{1,64}`, otherwise `400`. The new session gets `ttl` and `allocatedTimeSeconds` from the saved **Session TTL** admin setting.

`SessionProvider` calls it when `GET` returns `404`, so every visitor has a stored session. Without a signed-in user the id is a guest id (`guest_<uuid>`) kept in the `guestSessionId` cookie.

## Expiry

Cosmos deletes a session its `ttl` seconds after its **last write**, with no cleanup code in the app: the `userSessions` container has a `defaultTtl`, and each session also carries its own `ttl` (which takes precedence). The container value is kept in sync with the **Session TTL** admin setting.

Changing the setting only affects sessions created afterwards, because each session keeps its own `ttl`.

## Keeping a session alive

Any write restarts the TTL, so `PATCH` with `{ touch: true }` stamps `lastActiveAt` on the session and returns `{ touched: true }` (`404` if the session no longer exists). `SessionProvider` sends it while the visitor is active (pointer, key, scroll or the tab becoming visible again), at most once per quarter of the session TTL. An idle tab sends nothing and expires normally. If the touch returns `404` the provider creates a fresh session.

Playback and Wi-Fi updates also count as writes.

## `PATCH /api/sessions/:deploymentId/:id`

Updates the playback position or the Wi-Fi status of a session, or keeps it alive. Body must contain **one** of:

- `{ movieId: string, positionSeconds: number }` → calls `updatePlaybackPosition`.
- `{ wifiStatus: string }` → calls `updateSessionWifiStatus`.
- `{ touch: true }` → calls `touchSession` (see above).

Returns `400` if neither shape is present, or if the data context is invalid. A PATCH for a missing session creates it (with the configured TTL).

## Choosing a database

The store is fixed to Cosmos. `x-data-database` can still override the database name, and the collection defaults to `userSessions` (see [data-context.md](./data-context.md)). [`SessionContext.tsx`](../ui/SessionContext.tsx) always sends `X-Data-Store: cosmos` and `X-Data-Database: EntertainmentSystemDB`, and does not reload when the Mongo/Cosmos toggle changes.
