"use server";
import type { MovieCatalogItem } from "../api/data/schema";
import { cacheLife, cacheTag } from "next/cache";
import { getBaseUrl } from "../lib/getBaseUrl";

export interface MoviesPage {
  items: MovieCatalogItem[];
  hasMore: boolean;
}

/**
 * Browser-facing service: the UI (page/component) calls this server action,
 * which calls the /api/movies route handler, which talks to Cosmos DB.
 * Uses an absolute URL (via getBaseUrl) since relative fetches don't work server-side.
 * Paginated per genre (default 15/page) since the catalog holds 250k+ movies.
 */
export async function fetchMoviesByGenre(
  genre: string,
  page: number,
  pageSize = 15,
): Promise<MoviesPage> {
  "use cache";
  cacheLife("hours");
  cacheTag("movies");
  const params = new URLSearchParams({
    genre,
    page: String(page),
    pageSize: String(pageSize),
  });
  const res = await fetch(`${getBaseUrl()}/api/movies?${params}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch movies: ${res.status}`);
  }
  return res.json();
}
