# `cache.svc.ts` Documentation

Despite the filename, this is the **movie/Wi-Fi data access layer**, not an in-memory cache — it's a thin pass-through wrapper around [`dual-db-helper.ts`](../lib/dual-db-helper.ts), giving API routes a stable, service-shaped API regardless of which store (Mongo/Cosmos) backs a request. The actual page-level caching lives in [`movieCatalogClient.svc.ts`](./movie-catalog-client-service.md).

## Functions

### `getMovie(movieId, genre, context)`

Fetches a single movie by id + genre (genre is the partition key). Delegates to `getMovieById` in `dual-db-helper`.

### `listMovies(options?, context?)`

Lists movies, optionally filtered by `genre`, `search` (title substring), and `limit`. Throws if `context` is omitted. Delegates to `listMovies` in `dual-db-helper`.

### `createMovie(movie, context)`

Inserts a new movie document. Delegates to `createMovie` in `dual-db-helper`.

### `updateMovie(movie, context)`

Replaces an existing movie document. Delegates to `updateMovie` in `dual-db-helper`.

### `listMoviesByGenrePage(genre, page, pageSize, context, posterOnly = false)`

Paginated listing for a single genre — used by the browser-facing movie catalog since it holds 250k+ documents. Delegates to `listMoviesByGenrePage` in `dual-db-helper`.

### `getMediaServerForAccessPoint(apId, deploymentId, context)`

Looks up a Wi-Fi access point's profile (used to resolve which media server serves a given aircraft/deployment). Delegates to `getWifiAccessPoint` in `dual-db-helper`.

## Choosing a database

Every function takes a `DataContext` (see [data-context.md](./data-context.md)) that the caller must build via `getDataContext(request, body, defaultCollection)`. This service does not choose a database itself — it always uses whatever context it's given.
