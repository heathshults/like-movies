import type { MovieCatalogItem } from "../api/data/schema";

/**
 * Browser-facing service: the UI (page/component) calls this, which calls the
 * /api/movies route handler, which talks to Cosmos DB.
 */
export async function fetchMovies(): Promise<MovieCatalogItem[]> {
  const res = await fetch("/api/movies");
  if (!res.ok) {
    throw new Error(`Failed to fetch movies: ${res.status}`);
  }
  return res.json();
}
