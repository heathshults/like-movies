import { getMovieRecommendations, getUserProfile } from "../lib/dual-db-helper";
import type { DataContext } from "../lib/data-context";
import { listMovies } from "./cache.svc";
import type { MovieCatalogItem, Recommendation } from "../api/data/schema";

/**
 * Recommendation engine (POC/NoSQL approach): reuses the embedded `recommendations`
 * array on each movie document, plus genre tag-matching against a user's favorites.
 */
export async function getRecommendationsForMovie(
  movieId: string,
  genre: string,
  context: DataContext,
): Promise<Recommendation[]> {
  return getMovieRecommendations(movieId, genre, context);
}

export async function getRecommendationsForUser(
  userId: string,
  context: DataContext,
): Promise<MovieCatalogItem[]> {
  const user = await getUserProfile(userId, context);
  if (!user || user.favoriteGenres.length === 0) return [];

  const matches = await Promise.all(
    user.favoriteGenres.map((genre) => listMovies({ genre }, context)),
  );
  return matches.flat();
}
