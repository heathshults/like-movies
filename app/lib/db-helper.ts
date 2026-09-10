import { Collection, MongoClient } from "mongodb";
import type {
  Recommendation,
  MovieCatalogItem,
  PlaybackState,
  UserSessionItem,
  UserProfile,
  WifiAccessPointProfile,
} from "../api/data/schema";

const CONNECTION_STRING =
  process.env.MONGO_CONNECTION_STRING?.trim() || undefined;
const DATABASE_ID = process.env.MONGO_DATABASE ?? "EntertainmentSystemDB";

const client = new MongoClient(
  CONNECTION_STRING ?? "mongodb://127.0.0.1:27017",
);
const database = client.db(DATABASE_ID);
const catalogCollection: Collection<MovieCatalogItem> =
  database.collection("movieCatalog");
const sessionCollection: Collection<UserSessionItem> =
  database.collection("userSessions");
const usersCollection: Collection<UserProfile> = database.collection("users");
const wifiAccessPointsCollection: Collection<WifiAccessPointProfile> =
  database.collection("wifiAccessPoints");

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function assertConnectionString() {
  if (!CONNECTION_STRING) {
    throw new Error(
      "MONGO_CONNECTION_STRING must be set when using the Cosmos DB MongoDB API.",
    );
  }
}

// ==========================================
// 🛠️ COMPANION HELPER FUNCTIONS
// ==========================================

/**
 * 1. Fetch Recommendations for a Movie
 * Executes a high-performance point read using the Movie ID and its Genre (Partition Key).
 */
export async function getMovieRecommendations(
  movieId: string,
  genre: string,
): Promise<Recommendation[]> {
  assertConnectionString();
  const movie = await catalogCollection.findOne({ id: movieId, genre });
  return movie?.recommendations ?? [];
}

/**
 * 2. Update User Movie Playback Timestamp
 * Performs an atomic, in-place partial document modification (Patch).
 */
export async function updatePlaybackTimestamp(
  deploymentId: string,
  userId: string,
  movieId: string,
  positionSeconds: number,
): Promise<UserSessionItem | undefined> {
  assertConnectionString();
  const currentPlayback: PlaybackState = {
    movieId,
    lastPositionSeconds: positionSeconds,
    updatedAt: new Date().toISOString(),
  };
  await sessionCollection.updateOne(
    { id: userId, deploymentId },
    { $set: { currentPlayback } },
  );
  return getSession(userId, deploymentId);
}

/**
 * 3. List / Search Movie Catalog
 * Queries the catalog container, optionally scoped to a genre (partition key) and/or a text search.
 */
export async function listMovies(
  options: {
    genre?: string;
    search?: string;
    limit?: number;
  } = {},
): Promise<MovieCatalogItem[]> {
  assertConnectionString();
  const { genre, search, limit } = options;
  const filter: Record<string, unknown> = {};
  if (genre) filter.genre = genre;
  if (search) filter.title = { $regex: escapeRegex(search), $options: "i" };

  let cursor = catalogCollection.find(filter);
  cursor = cursor.sort({ releaseDate: -1 });
  if (limit) cursor = cursor.limit(limit);
  return cursor.toArray();
}

export async function createMovie(movie: MovieCatalogItem) {
  assertConnectionString();
  await catalogCollection.insertOne(movie);
  return movie;
}

export async function updateMovie(movie: MovieCatalogItem) {
  assertConnectionString();
  await catalogCollection.replaceOne(
    { id: movie.id, genre: movie.genre },
    movie,
  );
  return movie;
}

/**
 * 3b. Page through a single genre's catalog (partition-scoped, so this stays cheap
 * even with a large catalog). Fetches one extra row to know if another page exists.
 */
export async function listMoviesByGenrePage(
  genre: string,
  page: number,
  pageSize: number,
): Promise<{ items: MovieCatalogItem[]; hasMore: boolean }> {
  assertConnectionString();
  const resources = await catalogCollection
    .find({ genre })
    .sort({ releaseDate: -1 })
    .skip((page - 1) * pageSize)
    .limit(pageSize + 1)
    .toArray();

  return {
    items: resources.slice(0, pageSize),
    hasMore: resources.length > pageSize,
  };
}

/**
 * 4. Get a single Movie by ID (point read using its genre partition key)
 */
export async function getMovieById(
  movieId: string,
  genre: string,
): Promise<MovieCatalogItem | undefined> {
  assertConnectionString();
  return (await catalogCollection.findOne({ id: movieId, genre })) ?? undefined;
}

/**
 * 5. Get a User Session (point read using its deploymentId partition key)
 */
export async function getSession(
  userId: string,
  deploymentId: string,
): Promise<UserSessionItem | undefined> {
  assertConnectionString();
  return (
    (await sessionCollection.findOne({ id: userId, deploymentId })) ?? undefined
  );
}

/**
 * 6. Update a Session's Wi-Fi Status (e.g. authenticated/unauthenticated/throttled)
 */
export async function updateWifiStatus(
  deploymentId: string,
  userId: string,
  wifiStatus: UserSessionItem["wifiStatus"],
): Promise<UserSessionItem | undefined> {
  assertConnectionString();
  await sessionCollection.updateOne(
    { id: userId, deploymentId },
    { $set: { wifiStatus } },
  );
  return getSession(userId, deploymentId);
}

/**
 * 7. Get a User Profile (point read, partitioned by its own id)
 */
export async function getUserProfile(
  userId: string,
): Promise<UserProfile | undefined> {
  assertConnectionString();
  return (await usersCollection.findOne({ id: userId })) ?? undefined;
}

/**
 * 8. Get a Wi-Fi Access Point's cached routing profile (nearest media server)
 */
export async function getWifiAccessPoint(
  apId: string,
  deploymentId: string,
): Promise<WifiAccessPointProfile | undefined> {
  assertConnectionString();
  return (
    (await wifiAccessPointsCollection.findOne({ id: apId, deploymentId })) ??
    undefined
  );
}

export {
  catalogCollection,
  sessionCollection,
  usersCollection,
  wifiAccessPointsCollection,
};
