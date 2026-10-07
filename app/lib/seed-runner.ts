import type { MovieCatalogItem } from "../api/data/schema";

export const MOVIE_SEED_MARKER_ID = "movieCatalog";

export interface SourceFingerprint {
  sourceFile: string;
  sourceBytes: number;
  videoUrl: string;
}

export interface SeedMarker extends SourceFingerprint {
  id: typeof MOVIE_SEED_MARKER_ID;
  /** CSV rows consumed so far; lets an interrupted seed resume instead of restarting. */
  rowsDone: number;
  movieCount: number;
  status: "in-progress" | "complete";
  updatedAt: string;
}

export interface SeedTarget {
  readonly name: string;
  readMarker(): Promise<SeedMarker | undefined>;
  writeMarker(marker: SeedMarker): Promise<void>;
  writeMovies(movies: MovieCatalogItem[]): Promise<void>;
  syncMediaUrls(videoUrl: string): Promise<number>;
}

export type SeedPlan =
  | { action: "skip" }
  | { action: "sync-urls" }
  | { action: "seed"; resumeFrom: number; previousCount: number };

export interface SeedLogger {
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

export function planMovieSeed(
  marker: SeedMarker | undefined,
  fingerprint: SourceFingerprint,
  force: boolean,
): SeedPlan {
  const sameSource =
    marker?.sourceFile === fingerprint.sourceFile &&
    marker.sourceBytes === fingerprint.sourceBytes;
  if (force || !marker || !sameSource) {
    return { action: "seed", resumeFrom: 0, previousCount: 0 };
  }
  if (marker.status === "in-progress") {
    return {
      action: "seed",
      resumeFrom: marker.rowsDone,
      previousCount: marker.movieCount,
    };
  }
  return marker.videoUrl === fingerprint.videoUrl
    ? { action: "skip" }
    : { action: "sync-urls" };
}

interface ActiveTarget {
  target: SeedTarget;
  resumeFrom: number;
  movieCount: number;
}

export interface SeedMoviesOptions {
  fingerprint: SourceFingerprint;
  toMovie: (row: Record<string, string>) => MovieCatalogItem | undefined;
  logger: SeedLogger;
  batchSize?: number;
  checkpointEvery?: number;
  progressEvery?: number;
  now?: () => Date;
}

export interface SeedMoviesResult {
  rowsRead: number;
  skippedRows: number;
  succeeded: Record<string, number>;
  failed: string[];
}

/**
 * Streams CSV rows once and writes each batch to every target in parallel.
 * A target that errors is dropped (and logged) so the others keep going.
 */
export async function seedMovies(
  rows: AsyncIterable<Record<string, string>>,
  plans: { target: SeedTarget; resumeFrom: number; previousCount: number }[],
  options: SeedMoviesOptions,
): Promise<SeedMoviesResult> {
  const {
    fingerprint,
    toMovie,
    logger,
    batchSize = 1_000,
    checkpointEvery = 20,
    progressEvery = 50_000,
    now = () => new Date(),
  } = options;
  const failed: string[] = [];
  let active: ActiveTarget[] = plans.map((plan) => ({
    target: plan.target,
    resumeFrom: plan.resumeFrom,
    movieCount: plan.previousCount,
  }));

  const marker = (
    entry: ActiveTarget,
    rowsDone: number,
    status: SeedMarker["status"],
  ): SeedMarker => ({
    id: MOVIE_SEED_MARKER_ID,
    ...fingerprint,
    rowsDone,
    movieCount: entry.movieCount,
    status,
    updatedAt: now().toISOString(),
  });

  const dropFailed = (entry: ActiveTarget, error: unknown) => {
    const reason =
      error instanceof Error ? error.message : JSON.stringify(error);
    logger.error(`❌ ${entry.target.name}: movie seed stopped (${reason})`);
    failed.push(entry.target.name);
    active = active.filter((candidate) => candidate !== entry);
  };

  // Mark seeds as in-progress up front so an interruption before the first checkpoint is resumable.
  await Promise.all(
    active.map((entry) =>
      entry.target
        .writeMarker(marker(entry, entry.resumeFrom, "in-progress"))
        .catch((error) => dropFailed(entry, error)),
    ),
  );

  let rowsRead = 0;
  let skippedRows = 0;
  let flushes = 0;
  let nextProgress = progressEvery;
  let batch: { rowIndex: number; movie: MovieCatalogItem }[] = [];

  const flush = async () => {
    const currentBatch = batch;
    batch = [];
    flushes += 1;
    await Promise.all(
      active.map(async (entry) => {
        const movies = currentBatch
          .filter((item) => item.rowIndex >= entry.resumeFrom)
          .map((item) => item.movie);
        try {
          if (movies.length > 0) {
            await entry.target.writeMovies(movies);
            entry.movieCount += movies.length;
          }
          if (flushes % checkpointEvery === 0) {
            await entry.target.writeMarker(
              marker(entry, rowsRead, "in-progress"),
            );
          }
        } catch (error) {
          dropFailed(entry, error);
        }
      }),
    );
    if (rowsRead >= nextProgress) {
      nextProgress += progressEvery;
      const counts = active
        .map(
          (entry) =>
            `${entry.target.name}=${entry.movieCount.toLocaleString()}`,
        )
        .join(", ");
      logger.info(
        `   🔹 ${rowsRead.toLocaleString()} CSV rows processed (${counts})`,
      );
    }
  };

  for await (const row of rows) {
    const rowIndex = rowsRead;
    rowsRead += 1;
    if (active.length === 0) break;
    const movie = toMovie(row);
    if (!movie) {
      skippedRows += 1;
      continue;
    }
    batch.push({ rowIndex, movie });
    if (batch.length >= batchSize) await flush();
  }
  if (active.length > 0) await flush();

  const succeeded: Record<string, number> = {};
  await Promise.all(
    active.map(async (entry) => {
      try {
        await entry.target.writeMarker(marker(entry, rowsRead, "complete"));
        succeeded[entry.target.name] = entry.movieCount;
        logger.info(
          `✅ ${entry.target.name}: movie seed complete (${entry.movieCount.toLocaleString()} movies)`,
        );
      } catch (error) {
        dropFailed(entry, error);
      }
    }),
  );

  return { rowsRead, skippedRows, succeeded, failed };
}
