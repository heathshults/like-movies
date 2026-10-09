# `recommendation.svc.ts` Documentation

POC-style recommendation engine. Uses two simple NoSQL-friendly strategies instead of a real ML/ranking pipeline: embedded recommendation arrays on movie documents, and genre tag-matching against a user's favorite genres.

## Functions

### `getRecommendationsForMovie(movieId, genre, context)`

Returns the `recommendations` array embedded directly on a movie document (companion/similar-movie suggestions authored alongside the movie itself). Delegates to `getMovieRecommendations` in [`dual-db-helper.ts`](../lib/dual-db-helper.ts).

### `getRecommendationsForUser(userId, context)`

1. Loads the user's profile via `getUserProfile`.
2. If the user has no `favoriteGenres`, returns `[]`.
3. Otherwise calls `listMovies({ genre }, context)` (from [`cache.svc.ts`](./cache-service.md)) once per favorite genre, in parallel, and flattens the results.

## Choosing a database

Both functions take a `DataContext` argument built by the caller via `getDataContext()` (see [data-context.md](./data-context.md)) — this service has no default of its own and simply forwards whatever context it receives to `dual-db-helper` and `cache.svc`.
