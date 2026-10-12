import {
  createMovie as createMovieInDb,
  listMovies as listMoviesFromDb,
  listMoviesByGenrePage as listMoviesByGenrePageFromDb,
  updateMovie as updateMovieInDb,
  getMovieById,
  getWifiAccessPoint,
} from "../lib/dual-db-helper";
import type { DataContext } from "../lib/data-context";
import type {
  MovieCatalogItem,
  WifiAccessPointProfile,
} from "../api/data/schema";

export async function getMovie(
  movieId: string,
  genre: string,
  context: DataContext,
): Promise<MovieCatalogItem | undefined> {
  return getMovieById(movieId, genre, context);
}

export async function listMovies(
  options?: {
    genre?: string;
    search?: string;
    limit?: number;
  },
  context?: DataContext,
): Promise<MovieCatalogItem[]> {
  if (!context) throw new Error("A data context is required.");
  return listMoviesFromDb(options ?? {}, context);
}

export async function createMovie(
  movie: MovieCatalogItem,
  context: DataContext,
) {
  return createMovieInDb(movie, context);
}

export async function updateMovie(
  movie: MovieCatalogItem,
  context: DataContext,
) {
  return updateMovieInDb(movie, context);
}

export async function listMoviesByGenrePage(
  genre: string,
  page: number,
  pageSize: number,
  context: DataContext,
  posterOnly = false,
): Promise<{ items: MovieCatalogItem[]; hasMore: boolean }> {
  return listMoviesByGenrePageFromDb(
    genre,
    page,
    pageSize,
    context,
    posterOnly,
  );
}

export async function getMediaServerForAccessPoint(
  apId: string,
  deploymentId: string,
  context: DataContext,
): Promise<WifiAccessPointProfile | undefined> {
  return getWifiAccessPoint(apId, deploymentId, context);
}
