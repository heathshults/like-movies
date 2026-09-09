import type { Container, ItemDefinition } from "@azure/cosmos";
import {
  catalogContainer,
  wifiAccessPointsContainer,
  createMovie as createMovieInDb,
  listMovies as listMoviesFromDb,
  listMoviesByGenrePage as listMoviesByGenrePageFromDb,
  updateMovie as updateMovieInDb,
  getMovieById,
  getWifiAccessPoint,
} from "../lib/db-helper";
import type {
  MovieCatalogItem,
  WifiAccessPointProfile,
} from "../api/data/schema";

/**
 * Generic reusable cache service. Any part of the system that needs a fast, cached
 * point-read (backed by Cosmos DB's Integrated Cache) can call `getCachedItem`
 * instead of writing its own container.item(...).read() call.
 */
export async function getCachedItem<T extends ItemDefinition>(
  container: Container,
  id: string,
  partitionKey: string,
): Promise<T | undefined> {
  const { resource } = await container.item(id, partitionKey).read<T>();
  return resource;
}

export async function getMovie(
  movieId: string,
  genre: string,
): Promise<MovieCatalogItem | undefined> {
  return getMovieById(movieId, genre);
}

export async function listMovies(options?: {
  genre?: string;
  search?: string;
  limit?: number;
}): Promise<MovieCatalogItem[]> {
  return listMoviesFromDb(options);
}

export async function createMovie(movie: MovieCatalogItem) {
  return createMovieInDb(movie);
}

export async function updateMovie(movie: MovieCatalogItem) {
  return updateMovieInDb(movie);
}

export async function listMoviesByGenrePage(
  genre: string,
  page: number,
  pageSize: number,
): Promise<{ items: MovieCatalogItem[]; hasMore: boolean }> {
  return listMoviesByGenrePageFromDb(genre, page, pageSize);
}

export async function getMediaServerForAccessPoint(
  apId: string,
  deploymentId: string,
): Promise<WifiAccessPointProfile | undefined> {
  return getWifiAccessPoint(apId, deploymentId);
}

// Re-exported so callers with a new container/entity type can still use the generic cache helper directly.
export { catalogContainer, wifiAccessPointsContainer };
