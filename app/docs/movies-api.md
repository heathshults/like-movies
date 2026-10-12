# Movies API Documentation

Routes under `app/api/movies/`. All handlers delegate to [`cache.svc.ts`](./cache-service.md) (the movie data-access layer) and resolve their `DataContext` via `getDataContext()` (see [data-context.md](./data-context.md)).

## `GET /api/movies`

Returns up to 500 movies, unfiltered/unpaginated. Calls `listMovies({ limit: 500 }, context)`.

## `POST /api/movies`

Creates a new movie. Requires `id`, `title`, `genre`, `releaseDate` (strings) and `durationMinutes` (number) in the body; `description`, `tags`, `videoUrl`, `posterUrl` are optional. Returns `201` with the created movie, or `400`/`500` on validation/DB failure.

## `GET /api/movies/genre/:genre/:id`

Fetches one movie by id within a genre (genre is the Cosmos partition key). `404` if not found.

## `PATCH /api/movies/genre/:genre/:id`

Partially updates a movie (title, releaseDate, durationMinutes, description, tags, videoUrl, posterUrl — any field omitted keeps its existing value). `404` if the movie doesn't exist.

## `GET /api/movies/genre/:genre/:id/recommendations`

Returns the embedded recommendations array for a movie, via [`recommendation.svc.ts`](./recommendation-service.md).

## `GET /api/movies/genre/:genre/page/:page/size/:pageSize`

Paginated listing for one genre. `page` ≥ 1, `1 ≤ pageSize ≤ 100`; otherwise `400`. Calls `listMoviesByGenrePage`. Add `?posterOnly=true` to exclude movies whose `posterUrl` is a seeded placeholder (`/img/posters/...`); pagination is applied after the filter, so pages stay full.

## `GET /api/movies/limit/:limit`

Unfiltered listing capped at `:limit` (`1–500`). Calls `listMovies({ limit }, context)`.

## Choosing a database

Every route calls `getDataContext(request, body)` (default collection `"movieCatalog"`), so store/database can be overridden per request via headers or body fields:

```ts
fetch("/api/movies/limit/50", {
  headers: {
    "x-data-store": "cosmos",
    "x-data-database": "EntertainmentSystemDB",
  },
});
```

For `POST`/`PATCH`, the same override fields (`dataStore`, `database`, `collection`) can be included directly in the JSON body instead of headers — the movies management page ([`admin/movies/page.tsx`](../admin/movies/page.tsx)) does this, letting a user pick the store/database/collection from the UI.

Note: the server-action client [`movieCatalogClient.svc.ts`](./movie-catalog-client-service.md) that other pages use bypasses this flexibility — it always hardcodes Mongo / `EntertainmentSystemDB`.
