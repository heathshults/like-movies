import { createReadStream, existsSync } from "node:fs";
import { Collection, MongoClient } from "mongodb";
import { parse } from "csv-parse";
import type {
  MovieCatalogItem,
  UserProfile,
  WifiAccessPointProfile,
} from "./api/data/schema";
import { GENRES } from "./config/genres";

const CONNECTION_STRING =
  process.env.MONGO_CONNECTION_STRING?.trim() || undefined;
const DATABASE_ID = process.env.MONGO_DATABASE ?? "EntertainmentSystemDB";
const MOVIE_COUNT = process.env.MOVIE_COUNT
  ? Number(process.env.MOVIE_COUNT)
  : undefined;
// CSV export with TMDB movie metadata and poster paths. Drop your copy at this path, or point MOVIE_DATABASE_FILE elsewhere.
const DEFAULT_MOVIE_DATABASE_FILES = [
  "./data/movie_database_mapping.csv",
  "./data/TMDB_all_movies.csv",
];
const MOVIE_DATABASE_FILE =
  process.env.MOVIE_DATABASE_FILE ||
  process.env.MOVIE_IDS_FILE ||
  DEFAULT_MOVIE_DATABASE_FILES.find((filePath) => existsSync(filePath)) ||
  DEFAULT_MOVIE_DATABASE_FILES[0];
const FORCE_RESEED = process.env.FORCE_RESEED === "true";
const SEED_CONCURRENCY = 200;
// Placeholder shared video streamed by the simulated media server (docker-compose service "media-server").
// Swap for a real hosted video URL when available; all seeded movies point at the same file for this POC.
const PLACEHOLDER_VIDEO_URL =
  process.env.PLACEHOLDER_VIDEO_URL || "http://localhost:8082/sample.mp4";

if (!CONNECTION_STRING) {
  throw new Error(
    "MONGO_CONNECTION_STRING must be set when using the Cosmos DB MongoDB API.",
  );
}

const client = new MongoClient(CONNECTION_STRING);
const database = client.db(DATABASE_ID);

interface MovieSourceEntry {
  id: string;
  title: string;
  popularity: number;
  posterPath: string;
  releaseDate: string;
  genre?: string;
  overview?: string;
  runtime?: number;
}

function createMovieCsvParser(filePath: string) {
  return createReadStream(filePath).pipe(
    parse({ bom: true, columns: true, skip_empty_lines: true, trim: true }),
  );
}

class TopMovieHeap {
  private readonly items: MovieSourceEntry[] = [];

  constructor(private readonly limit: number) {}

  push(movie: MovieSourceEntry) {
    if (this.items.length < this.limit) {
      this.items.push(movie);
      this.bubbleUp(this.items.length - 1);
      return;
    }

    if (movie.popularity <= this.items[0].popularity) return;
    this.items[0] = movie;
    this.bubbleDown(0);
  }

  toSortedArray() {
    return [...this.items].sort(
      (left, right) => right.popularity - left.popularity,
    );
  }

  private bubbleUp(index: number) {
    let currentIndex = index;
    while (currentIndex > 0) {
      const parentIndex = Math.floor((currentIndex - 1) / 2);
      if (
        this.items[parentIndex].popularity <=
        this.items[currentIndex].popularity
      )
        break;
      this.swap(parentIndex, currentIndex);
      currentIndex = parentIndex;
    }
  }

  private bubbleDown(index: number) {
    let currentIndex = index;
    while (true) {
      const leftIndex = currentIndex * 2 + 1;
      const rightIndex = currentIndex * 2 + 2;
      let smallestIndex = currentIndex;

      if (
        leftIndex < this.items.length &&
        this.items[leftIndex].popularity < this.items[smallestIndex].popularity
      ) {
        smallestIndex = leftIndex;
      }
      if (
        rightIndex < this.items.length &&
        this.items[rightIndex].popularity < this.items[smallestIndex].popularity
      ) {
        smallestIndex = rightIndex;
      }
      if (smallestIndex === currentIndex) break;

      this.swap(currentIndex, smallestIndex);
      currentIndex = smallestIndex;
    }
  }

  private swap(leftIndex: number, rightIndex: number) {
    const left = this.items[leftIndex];
    this.items[leftIndex] = this.items[rightIndex];
    this.items[rightIndex] = left;
  }
}

function readFirst(row: Record<string, string>, columnNames: string[]) {
  for (const columnName of columnNames) {
    const value = row[columnName];
    if (value?.trim()) return value.trim();
  }
  return undefined;
}

function parseMovieRow(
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
  const title = readFirst(normalizedRow, [
    "title",
    "original_title",
    "originaltitle",
    "name",
    "movie_title",
  ]);
  const posterPath = readFirst(normalizedRow, [
    "poster_path",
    "posterpath",
    "poster",
    "poster_url",
    "posterurl",
  ]);
  const releaseDate = readFirst(normalizedRow, ["release_date", "releasedate"]);
  if (!id || !title || !posterPath || !releaseDate) return undefined;

  const popularity = Number(readFirst(normalizedRow, ["popularity"])) || 0;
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
    popularity,
    posterPath,
    releaseDate,
    genre: readFirst(normalizedRow, ["genre", "genres"]),
    overview: readFirst(normalizedRow, ["overview", "description"]),
    runtime,
  };
}

// Streams large CSV exports and keeps only the top `limit` rows by popularity.
async function loadTopMovies(
  filePath: string,
  limit: number,
): Promise<MovieSourceEntry[]> {
  const topMovies = new TopMovieHeap(limit);
  const parser = createMovieCsvParser(filePath);

  let parsedCount = 0;
  let skippedCount = 0;
  for await (const row of parser) {
    const movie = parseMovieRow(row);
    if (!movie) {
      skippedCount += 1;
      continue;
    }

    parsedCount += 1;
    topMovies.push(movie);
  }

  console.log(
    `   🔹 Parsed ${parsedCount} movie rows (${skippedCount} skipped without id/title/poster/releaseDate)`,
  );
  return topMovies.toSortedArray();
}

function buildMovie(
  index: number,
  sourceMovie: MovieSourceEntry,
): MovieCatalogItem {
  const id = `movie_${sourceMovie.id}`;
  const genre = resolveGenre(sourceMovie.genre, index);

  return {
    id,
    title: sourceMovie.title,
    genre,
    durationMinutes: sourceMovie.runtime || 80 + (index % 60),
    releaseDate: sourceMovie.releaseDate,
    videoUrl: PLACEHOLDER_VIDEO_URL,
    posterUrl: `/api/posters/${sourceMovie.posterPath
      .split("/")
      .filter(Boolean)
      .map((segment) => encodeURIComponent(segment))
      .join("/")}`,
    description:
      sourceMovie.overview ||
      `A ${genre.toLowerCase()} story: ${sourceMovie.title}.`,
    tags: [genre.toLowerCase()],
    recommendations: [],
    _ts: 0,
  };
}

function resolveGenre(sourceGenre: string | undefined, index: number): string {
  const candidateGenres = sourceGenre
    ?.split(/[|,]/)
    .map((genre) => genre.trim())
    .filter(Boolean);
  const matchingGenre = candidateGenres?.find((genre) =>
    GENRES.includes(genre as (typeof GENRES)[number]),
  );
  return matchingGenre ?? GENRES[index % GENRES.length];
}

const SAMPLE_WIFI_ACCESS_POINTS: WifiAccessPointProfile[] = [
  {
    id: "ap_001",
    deploymentId: "fleet_bus_8821",
    apId: "ap_001",
    nearestMediaServerUrl: "http://localhost:8082",
  },
  {
    id: "ap_002",
    deploymentId: "fleet_bus_8821",
    apId: "ap_002",
    nearestMediaServerUrl: "http://localhost:8082",
  },
];

const SAMPLE_USERS: UserProfile[] = [
  {
    id: "user_001",
    name: "Ada Lovelace",
    email: "ada@example.com",
    favoriteGenres: ["Sci-Fi", "Drama"],
    createdAt: new Date().toISOString(),
  },
  {
    id: "user_002",
    name: "Grace Hopper",
    email: "grace@example.com",
    favoriteGenres: ["Comedy", "Documentary"],
    createdAt: new Date().toISOString(),
  },
  {
    id: "user_003",
    name: "Alan Turing",
    email: "alan@example.com",
    favoriteGenres: ["Thriller", "Sci-Fi"],
    createdAt: new Date().toISOString(),
  },
  {
    id: "user_004",
    name: "Katherine Johnson",
    email: "katherine@example.com",
    favoriteGenres: ["Drama", "Fantasy"],
    createdAt: new Date().toISOString(),
  },
  {
    id: "user_005",
    name: "Margaret Hamilton",
    email: "margaret@example.com",
    favoriteGenres: ["Action", "Animation"],
    createdAt: new Date().toISOString(),
  },
];

// Runs upserts in fixed-size batches to avoid overwhelming the emulator with 1000 concurrent requests.
async function upsertInBatches<T extends object>(
  items: T[],
  upsert: (item: T) => Promise<unknown>,
) {
  for (let i = 0; i < items.length; i += SEED_CONCURRENCY) {
    const batch = items.slice(i, i + SEED_CONCURRENCY);
    await Promise.all(batch.map(upsert));
  }
}

async function getItemCount<T extends object>(
  collection: Collection<T>,
): Promise<number> {
  return collection.countDocuments();
}

async function seedIfMissing<T extends object>(
  label: string,
  collection: Collection<T>,
  expectedCount: number,
  items: T[],
  upsert: (item: T) => Promise<unknown>,
) {
  const existingCount = await getItemCount(collection);

  if (!FORCE_RESEED && existingCount >= expectedCount) {
    console.log(`   🔹 ${label} already seeded (${existingCount} found)`);
    return;
  }

  const reason = FORCE_RESEED
    ? "force reseed requested"
    : `${existingCount}/${expectedCount} found`;
  console.log(`🌱 Seeding ${items.length} ${label} (${reason})...`);
  await upsertInBatches(items, upsert);
  console.log(`   🔹 Seeded ${items.length} ${label}`);
}

async function seedAllMoviesFromCsv(
  collection: Collection<MovieCatalogItem>,
): Promise<number> {
  const parser = createMovieCsvParser(MOVIE_DATABASE_FILE);
  let parsedCount = 0;
  let skippedCount = 0;
  let seededCount = 0;
  let batch: MovieCatalogItem[] = [];

  const flushBatch = async () => {
    if (batch.length === 0) return;
    const currentBatch = batch;
    batch = [];
    await upsertInBatches(currentBatch, (movie) =>
      collection.replaceOne({ id: movie.id, genre: movie.genre }, movie, {
        upsert: true,
      }),
    );
    seededCount += currentBatch.length;
    if (seededCount % 10_000 === 0) {
      console.log(`   🔹 Seeded ${seededCount} movies...`);
    }
  };

  for await (const row of parser) {
    const sourceMovie = parseMovieRow(row);
    if (!sourceMovie) {
      skippedCount += 1;
      continue;
    }

    parsedCount += 1;
    batch.push(buildMovie(parsedCount, sourceMovie));
    if (batch.length >= SEED_CONCURRENCY) {
      await flushBatch();
    }
  }

  await flushBatch();
  console.log(
    `   🔹 Parsed ${parsedCount} movie rows (${skippedCount} skipped without id/title/poster/releaseDate)`,
  );
  return seededCount;
}

async function ensureCollection(name: string, shardKey: string) {
  const exists = await database
    .listCollections({ name }, { nameOnly: true })
    .hasNext();
  if (exists) return;

  await database.createCollection(name);
  console.log(`📦 Collection created: "${name}" (key field: ${shardKey})`);
}

async function initializeDatabase() {
  console.log("🎬 Initializing Cosmos DB Layer...");

  try {
    await ensureCollection("movieCatalog", "genre");
    await ensureCollection("userSessions", "deploymentId");
    await ensureCollection("users", "id");
    await ensureCollection("wifiAccessPoints", "deploymentId");

    const catalogCollection =
      database.collection<MovieCatalogItem>("movieCatalog");
    const sessionCollection = database.collection("userSessions");
    const usersCollection = database.collection<UserProfile>("users");
    const wifiAccessPointsCollection =
      database.collection<WifiAccessPointProfile>("wifiAccessPoints");

    await catalogCollection.createIndex({ genre: 1, releaseDate: -1 });
    await sessionCollection.createIndex({ id: 1, deploymentId: 1 });
    console.log(`✅ MongoDB database validated: "${DATABASE_ID}"`);

    if (FORCE_RESEED) {
      console.log("♻️ Clearing movieCatalog for a clean movie reseed...");
      await catalogCollection.deleteMany({});
    }

    // 6. Seed Wi-Fi Access Points when the persisted volume is empty or incomplete
    await seedIfMissing(
      "wifi access points",
      wifiAccessPointsCollection,
      SAMPLE_WIFI_ACCESS_POINTS.length,
      SAMPLE_WIFI_ACCESS_POINTS,
      (ap) =>
        wifiAccessPointsCollection.replaceOne(
          { id: ap.id, deploymentId: ap.deploymentId },
          ap,
          { upsert: true },
        ),
    );

    // 7. Seed Users when the persisted volume is empty or incomplete
    await seedIfMissing(
      "users",
      usersCollection,
      SAMPLE_USERS.length,
      SAMPLE_USERS,
      (user) =>
        usersCollection.replaceOne({ id: user.id }, user, { upsert: true }),
    );

    // 8. Seed Movie Catalog from the CSV export when missing/incomplete
    const existingMovieCount = await getItemCount(catalogCollection);
    if (FORCE_RESEED || existingMovieCount === 0) {
      console.log(`📖 Reading movie database from "${MOVIE_DATABASE_FILE}"...`);

      if (MOVIE_COUNT) {
        const topMovies = await loadTopMovies(MOVIE_DATABASE_FILE, MOVIE_COUNT);
        if (topMovies.length === 0) {
          throw new Error(
            "No importable movies found in the CSV (expected id/title/poster columns).",
          );
        }
        const movies = topMovies.map((sourceMovie, index) =>
          buildMovie(index + 1, sourceMovie),
        );
        await seedIfMissing(
          "movies",
          catalogCollection,
          MOVIE_COUNT,
          movies,
          (movie) =>
            catalogCollection.replaceOne(
              { id: movie.id, genre: movie.genre },
              movie,
              { upsert: true },
            ),
        );
      } else {
        console.log("🌱 Seeding all importable movies from CSV...");
        const seededCount = await seedAllMoviesFromCsv(catalogCollection);
        if (seededCount === 0) {
          throw new Error(
            "No importable movies found in the CSV (expected id/title/poster columns).",
          );
        }
        console.log(`   🔹 Seeded ${seededCount} movies`);
      }
    } else {
      console.log(`   🔹 movies already seeded (${existingMovieCount} found)`);
    }

    console.log(
      "\n🚀 POC Environment Ready. All systems initialized successfully.",
    );
    //eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    console.error("❌ Initialization failed:", error.message);
    process.exitCode = 1;
  }
}

initializeDatabase();
