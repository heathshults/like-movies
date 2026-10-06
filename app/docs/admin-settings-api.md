# Admin Settings API Documentation

Route: `app/api/admin/settings/route.ts` → `/api/admin/settings`

Manages inflight system settings (session TTL, cache TTL) and keeps a Cosmos DB container's `defaultTtl` in sync with the configured session TTL.

## `GET /api/admin/settings`

Returns the current settings from [`admin-settings.ts`](../lib/admin-settings.ts), overlaying `sessionTtlMinutes` with the live value read from the Cosmos `userSessions` container's `defaultTtl` when Cosmos is reachable (`getCosmosSessionTtlMinutes`). Falls back silently (logs a warning) if Cosmos is unavailable.

## `PATCH /api/admin/settings`

Body must be `{ sessionTtlMinutes: number (15–480), cacheTtlHours: number (1–72) }` — validated by `isValidSettings`. On success:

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
