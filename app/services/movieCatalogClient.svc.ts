"use server";
import type { MovieCatalogItem } from "../api/data/schema";
import { getBaseUrl } from "../lib/getBaseUrl";
import { getAdminSettings } from "../lib/admin-settings";
import { fetchTimeoutMs } from "../lib/admin-settings-shared";
import { fetchWithTimeout } from "../lib/fetch-timeout";
import type { DataStore } from "../ui/DatabaseSelectionContext";

// Recommendations are best-effort, so a settings outage just means no timeout.
async function optionalTimeoutMs() {
  try {
    return fetchTimeoutMs(await getAdminSettings());
  } catch {
    return undefined;
  }
}

function movieHeaders(store: DataStore, collection = "movieCatalog") {
  return {
    "X-Data-Store": store,
    "X-Data-Database": "EntertainmentSystemDB",
    "X-Data-Collection": collection,
  };
}

export interface MoviesPage {
  items: MovieCatalogItem[];
  hasMore: boolean;
}

const moviePageCache = new Map<
  string,
  { expiresAt: number; page: MoviesPage }
>();

export async function clearMoviePageCache() {
  moviePageCache.clear();
}

/**
 * Browser-facing service: the UI (page/component) calls this server action,
 * which calls the /api/movies route handler, which talks to Cosmos DB.
 * Uses an absolute URL (via getBaseUrl) since relative fetches don't work server-side.
 * Paginated per genre (default 15/page) since the catalog holds 250k+ movies.
 */
export async function fetchMoviesByGenre(
  store: DataStore,
  genre: string,
  page: number,
  pageSize = 15,
): Promise<MoviesPage> {
  const settings = await getAdminSettings();
  const { cacheTtlHours } = settings;
  const cacheKey = `${store}:${genre}:${page}:${pageSize}:${cacheTtlHours}:posterOnly`;
  const cached = moviePageCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.page;

  const res = await fetchWithTimeout(
    `${getBaseUrl()}/api/movies/genre/${encodeURIComponent(genre)}/page/${page}/size/${pageSize}?posterOnly=true`,
    { headers: movieHeaders(store) },
    fetchTimeoutMs(settings),
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch movies: ${res.status}`);
  }
  const moviePage = (await res.json()) as MoviesPage;
  moviePageCache.set(cacheKey, {
    expiresAt: Date.now() + cacheTtlHours * 60 * 60 * 1000,
    page: moviePage,
  });
  return moviePage;
}

/**
 * Fetch personalized movie recommendations for a user based on their profile and favorite genres.
 */
export async function fetchUserRecommendations(
  store: DataStore,
  userId = "user_001",
): Promise<MovieCatalogItem[]> {
  try {
    const res = await fetchWithTimeout(
      `${getBaseUrl()}/api/users/${encodeURIComponent(userId)}/recommendations`,
      { headers: movieHeaders(store, "users") },
      await optionalTimeoutMs(),
    );
    if (!res.ok) return [];
    return res.json();
  } catch (err) {
    console.warn("Failed to fetch user recommendations", err);
    return [];
  }
}

/**
 * Fetch companion recommendations for a specific movie.
 */
export async function fetchMovieRecommendations(
  store: DataStore,
  genre: string,
  movieId: string,
): Promise<{ movieId: string; title: string }[]> {
  try {
    const res = await fetchWithTimeout(
      `${getBaseUrl()}/api/movies/genre/${encodeURIComponent(genre)}/${encodeURIComponent(movieId)}/recommendations`,
      { headers: movieHeaders(store) },
      await optionalTimeoutMs(),
    );
    if (!res.ok) return [];
    return res.json();
  } catch (err) {
    console.warn("Failed to fetch movie recommendations", err);
    return [];
  }
}
