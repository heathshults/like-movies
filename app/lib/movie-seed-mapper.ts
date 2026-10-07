import type { MovieCatalogItem } from "../api/data/schema";
import { GENRES } from "../config/genres";

export interface MovieSourceEntry {
  id: string;
  title: string;
  popularity: number;
  posterPath?: string;
  releaseDate: string;
  genre?: string;
  overview?: string;
  runtime?: number;
}

export interface MovieMediaUrls {
  videoUrl: string;
}

const PLACEHOLDER_POSTER_COUNT = 10;
const EXPLICIT_CERTIFICATIONS = new Set(["NC-17", "X", "XXX", "ADULT"]);
const EXPLICIT_REGEX =
  /\b(porn|porno|pornography|erotic|erotica|xxx|softcore|hardcore|hentai|orgasm|unsimulated sex|sexual intercourse|nude scenes|swapping|fetish|explicit sex|group sex)\b/i;

function readFirst(row: Record<string, string>, columnNames: string[]) {
  for (const columnName of columnNames) {
    const value = row[columnName];
    if (value?.trim()) return value.trim();
  }
  return undefined;
}

/** Stable numeric bucket for an id so fallback values never change between seed runs. */
export function stableBucket(id: string, buckets: number): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + Number(char.codePointAt(0))) >>> 0;
  return hash % buckets;
}

export function isExplicit(
  title: string,
  keywords: string,
  certification: string | undefined,
): boolean {
  if (certification && EXPLICIT_CERTIFICATIONS.has(certification)) return true;
  return EXPLICIT_REGEX.test(title) || EXPLICIT_REGEX.test(keywords);
}

/**
 * Maps a raw CSV row to a movie entry. Only a missing id or explicit content
 * rejects a row; every other missing field gets a placeholder.
 */
export function parseMovieRow(
  row: Record<string, string>,
): MovieSourceEntry | undefined {
  const normalizedRow = Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key.trim().toLowerCase(),
      value,
    ]),
  );
  const id = readFirst(normalizedRow, [
    "id",
    "tmdb_id",
    "tmdbid",
    "movie_id",
    "movieid",
  ]);
  if (!id) return undefined;

  const title =
    readFirst(normalizedRow, [
      "title",
      "original_title",
      "originaltitle",
      "name",
      "movie_title",
    ]) ?? `Untitled (TMDB ${id})`;
  const certification = readFirst(normalizedRow, [
    "certification_us",
    "certification",
    "rating",
  ])?.toUpperCase();
  const keywords = readFirst(normalizedRow, ["keywords", "tags"]) ?? "";
  if (isExplicit(title, keywords, certification)) return undefined;

  const runtime =
    Number(
      readFirst(normalizedRow, [
        "runtime",
        "durationminutes",
        "duration_minutes",
        "duration",
      ]),
    ) || undefined;

  return {
    id,
    title,
    popularity: Number(readFirst(normalizedRow, ["popularity"])) || 0,
    posterPath: readFirst(normalizedRow, [
      "poster_path",
      "posterpath",
      "poster",
      "poster_url",
      "posterurl",
    ]),
    releaseDate:
      readFirst(normalizedRow, ["release_date", "releasedate"]) ?? "",
    genre: readFirst(normalizedRow, ["genre", "genres"]),
    overview: readFirst(normalizedRow, ["overview", "description"]),
    runtime,
  };
}

export function resolveGenre(sourceGenre: string | undefined, id: string) {
  const matchingGenre = sourceGenre
    ?.split(/[|,]/)
    .map((genre) => genre.trim())
    .find((genre) => GENRES.includes(genre as (typeof GENRES)[number]));
  return matchingGenre ?? GENRES[stableBucket(id, GENRES.length)];
}

export function buildPosterUrl(id: string, posterPath: string | undefined) {
  if (!posterPath) {
    const index = stableBucket(id, PLACEHOLDER_POSTER_COUNT) + 1;
    return `/img/posters/poster-${String(index).padStart(2, "0")}.svg`;
  }
  return `/api/posters/${posterPath
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/")}`;
}

export function buildMovie(
  sourceMovie: MovieSourceEntry,
  media: MovieMediaUrls,
): MovieCatalogItem {
  const genre = resolveGenre(sourceMovie.genre, sourceMovie.id);
  return {
    id: `movie_${sourceMovie.id}`,
    title: sourceMovie.title,
    genre,
    durationMinutes:
      sourceMovie.runtime || 80 + stableBucket(sourceMovie.id, 60),
    releaseDate: sourceMovie.releaseDate,
    videoUrl: media.videoUrl,
    posterUrl: buildPosterUrl(sourceMovie.id, sourceMovie.posterPath),
    description:
      sourceMovie.overview ||
      `A ${genre.toLowerCase()} story: ${sourceMovie.title}.`,
    tags: [genre.toLowerCase()],
    recommendations: [],
    _ts: 0,
  };
}
