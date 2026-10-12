# Admin Settings API Documentation

Route: `app/api/admin/settings/route.ts` → `/api/admin/settings`

Manages inflight system settings and keeps a Cosmos DB container's `defaultTtl` in sync with the configured session TTL.

| Setting                                                             | Range                                          | Default  | Used by                                                                              |
| ------------------------------------------------------------------- | ---------------------------------------------- | -------- | ------------------------------------------------------------------------------------ |
| `sessionTtlMinutes`                                                 | 15–480                                         | 120      | Cosmos session expiry and new-session TTL (see [sessions-api.md](./sessions-api.md)) |
| `cacheTtlHours`                                                     | 1–72                                           | 24       | Movie page cache in [`movieCatalogClient.svc.ts`](./movie-catalog-client-service.md) |
| `fetchTimeoutEnabled`                                               | boolean                                        | `false`  | Abort requests that get no response in time                                          |
| `fetchTimeoutSeconds`                                               | 1–60                                           | 10       | The abort delay when enabled                                                         |
| `uplinkProvider`                                                    | `viasat`, `gogo`, `starlink`, `att`, `verizon` | `viasat` | Stored only; nothing reads it yet                                                    |
| `bandwidthCapMb`                                                    | 50–1000                                        | 250      | Stored only; nothing enforces it yet                                                 |
| `backgroundSyncEnabled`, `autoBackupEnabled`, `rateLimitingEnabled` | boolean                                        | `true`   | Stored only; no background service behind them yet                                   |

The "stored only" settings are saved so the admin page shows the same values when someone returns, but they don't change app behaviour.

## Autosave

The admin page has no Save button. Every change is sent as a full `PATCH` (below):

- Switches and the provider select save immediately.
- Sliders update their label while dragging and save when released, after a 400 ms pause (so holding an arrow key sends one request).
- Saves never overlap: while one is in flight, newer values replace each other and only the latest is sent next. This is [`createAutosave`](../ui/createAutosave.ts).
- A pending change is flushed when the page is left. A change made less than 400 ms before closing the tab can be lost.
- Controls stay disabled until the stored settings have loaded, so defaults can never overwrite them.
- A chip beside the title shows Saving / All changes saved / Save failed (click to retry). "Reset to Aircraft Defaults" asks for confirmation, then saves the defaults at once.

Defaults, limits and validation live in [`admin-settings-shared.ts`](../lib/admin-settings-shared.ts) so the admin page and the route share them.

## Request timeouts

When enabled, requests are aborted if no response arrives within `fetchTimeoutSeconds`. The clock starts when the call is made and stops when the response headers arrive (reading a slow body is not limited), so it is not a page-load limit. Implemented by [`fetchWithTimeout`](../lib/fetch-timeout.ts), which throws `FetchTimeoutError` ("Request timed out after Ns").

- Server-side: the movie catalog service reads the setting directly.
- Browser: `fetchWithAdminTimeout` ([`clientFetch.ts`](../ui/clientFetch.ts)) reads `GET /api/settings/public` (cached 30 s; the admin page clears the cache on save). Applied to session load/create/update, the data-store health poll and the admin movie list read. Movie create/update/delete are not timed out, because an aborted write may still complete on the server.
- A timeout is not a store outage: it does not trigger the Mongo/Cosmos fallback.

## `GET /api/settings/public`

`app/api/settings/public/route.ts`. Returns `{ sessionTtlMinutes, fetchTimeoutEnabled, fetchTimeoutSeconds }` for the browser (guest cookie lifetime and timeout). Falls back to the defaults if settings cannot be read.

## `GET /api/admin/settings`

Returns the current settings from [`admin-settings.ts`](../lib/admin-settings.ts), overlaying `sessionTtlMinutes` with the live value read from the Cosmos `userSessions` container's `defaultTtl` when Cosmos is reachable (`getCosmosSessionTtlMinutes`). Falls back silently (logs a warning) if Cosmos is unavailable.

## `PATCH /api/admin/settings`

Body must be the complete settings object (every field in the table above) within the ranges shown — validated by `isValidAdminSettings`. On success:

1. `updateCosmosSessionTtl` — creates/updates the Cosmos `userSessions` container's `defaultTtl` to match `sessionTtlMinutes * 60`.
2. `saveAdminSettings` — persists settings (see `admin-settings.ts`).
3. `clearMoviePageCache` — invalidates the in-memory movie page cache in [`movieCatalogClient.svc.ts`](./movie-catalog-client-service.md) so the new `cacheTtlHours` takes effect immediately.

Returns `400` for invalid input, `500` on failure.

## Choosing a database

**This route does not use `getDataContext`.** It talks to Cosmos directly and is hardcoded to:

- Store: Cosmos only (uses `CosmosClient` directly, no Mongo path)
- Database: `process.env.COSMOS_DATABASE ?? "EntertainmentSystemDB"`
- Container: `"userSessions"`

There is no header/body override available for this endpoint — unlike the movies/sessions APIs, you cannot redirect it to a different store or database per request.
