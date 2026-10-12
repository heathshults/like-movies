# `movieCatalogClient.svc.ts` Documentation

Browser/server-action-facing client for the movie catalog. Runs as a Next.js server action (`"use server"`) — UI components call these functions directly, which internally `fetch()` the `/api/movies/...` route handlers over HTTP (using an absolute URL via `getBaseUrl()`, since relative fetches don't work server-side).

## Helpers

### `movieHeaders(store, collection = "movieCatalog")`

Builds the headers sent with every request: `X-Data-Store: <store>`, `X-Data-Database: EntertainmentSystemDB`, `X-Data-Collection: <collection>`. The store (`"mongo"` or `"cosmos"`) is supplied by the caller, typically `dataStore` from `useDatabaseSelection()`.

### `moviePageCache`

An in-memory `Map` keyed by `${store}:${genre}:${page}:${pageSize}:${cacheTtlHours}`, storing `{ expiresAt, page }`. The store is part of the key so Mongo and Cosmos pages never mix. TTL comes from the admin-configurable `cacheTtlHours` setting.

## Functions

### `clearMoviePageCache()`

Empties `moviePageCache`. Called by `/api/admin/settings` PATCH whenever settings are saved, so a changed TTL (or any other setting update) doesn't serve stale pages.

### `fetchMoviesByGenre(store, genre, page, pageSize = 15)`

Returns a paginated page of movies for one genre, excluding movies with a placeholder poster (the request always sends `?posterOnly=true`). Checks `moviePageCache` first; on a miss, calls `GET /api/movies/genre/:genre/page/:page/size/:pageSize` and caches the result for `cacheTtlHours` (from [`admin-settings.ts`](../lib/admin-settings.ts)).

### `fetchUserRecommendations(store, userId = "user_001")`

Calls `GET /api/users/:userId/recommendations` (with `X-Data-Collection` overridden to `users`). Returns `[]` on any failure instead of throwing.

### `fetchMovieRecommendations(store, genre, movieId)`

Calls `GET /api/movies/genre/:genre/:movieId/recommendations`. Returns `[]` on any failure instead of throwing.

## Request timeout

Each request goes through `fetchWithTimeout`, using the admin **Request Timeouts** setting (see [admin-settings-api.md](./admin-settings-api.md)). On timeout, `fetchMoviesByGenre` throws `Request timed out after Ns`; the recommendation functions return `[]`. If settings cannot be read, recommendations are fetched without a timeout.

## Choosing a database

Every fetch takes a `store` (`"mongo"` or `"cosmos"`) as its first argument; the database is always `EntertainmentSystemDB`. `MoviesList` passes the global toggle value and reloads its rows when it changes. The server may still fall back to the other store if the selected one is down (see `withStoreFallback`).
