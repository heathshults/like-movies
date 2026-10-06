# `movieCatalogClient.svc.ts` Documentation

Browser/server-action-facing client for the movie catalog. Runs as a Next.js server action (`"use server"`) — UI components call these functions directly, which internally `fetch()` the `/api/movies/...` route handlers over HTTP (using an absolute URL via `getBaseUrl()`, since relative fetches don't work server-side).

## Constants

### `MOVIE_HEADERS`

Fixed headers sent with every request: `X-Data-Store: mongo`, `X-Data-Database: EntertainmentSystemDB`, `X-Data-Collection: movieCatalog`. This means calls through this service are **hardcoded to Mongo / `EntertainmentSystemDB`** — they don't accept a caller-supplied `DataContext`.

### `moviePageCache`

An in-memory `Map` keyed by `${genre}:${page}:${pageSize}:${cacheTtlHours}`, storing `{ expiresAt, page }`. This is the actual cache referenced by the file's purpose — TTL comes from the admin-configurable `cacheTtlHours` setting.

## Functions

### `clearMoviePageCache()`

Empties `moviePageCache`. Called by `/api/admin/settings` PATCH whenever settings are saved, so a changed TTL (or any other setting update) doesn't serve stale pages.

### `fetchMoviesByGenre(genre, page, pageSize = 15)`

Returns a paginated page of movies for one genre. Checks `moviePageCache` first; on a miss, calls `GET /api/movies/genre/:genre/page/:page/size/:pageSize` and caches the result for `cacheTtlHours` (from [`admin-settings.ts`](../lib/admin-settings.ts)).

### `fetchUserRecommendations(userId = "user_001")`

Calls `GET /api/users/:userId/recommendations` (with `X-Data-Collection` overridden to `users`). Returns `[]` on any failure instead of throwing.

### `fetchMovieRecommendations(genre, movieId)`

Calls `GET /api/movies/genre/:genre/:movieId/recommendations`. Returns `[]` on any failure instead of throwing.

## Choosing a database

This service does **not** expose a way to choose the database — every fetch uses the hardcoded `MOVIE_HEADERS` (Mongo / `EntertainmentSystemDB`). To hit a different store/database, call the `/api/movies/...` routes directly with your own `x-data-*` headers instead of going through this service.
