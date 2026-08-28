import { getMovieRecommendations, getUserProfile } from "../lib/db-helper";
import { listMovies } from "./cache.svc";
import type { MovieCatalogItem, Recommendation } from "../api/data/schema";

/**
 * Recommendation engine (POC/NoSQL approach): reuses the embedded `recommendations`
 * array on each movie document, plus genre tag-matching against a user's favorites.
 */
export async function getRecommendationsForMovie(
  movieId: string,
  genre: string,
): Promise<Recommendation[]> {
  return getMovieRecommendations(movieId, genre);
}

export async function getRecommendationsForUser(
  userId: string,
): Promise<MovieCatalogItem[]> {
  const user = await getUserProfile(userId);
  if (!user || user.favoriteGenres.length === 0) return [];

  const matches = await Promise.all(
    user.favoriteGenres.map((genre) => listMovies({ genre })),
  );
  return matches.flat();
}
