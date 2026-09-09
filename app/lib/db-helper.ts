import {
  CosmosClient,
  Database,
  Container,
  PatchOperation,
} from "@azure/cosmos";
import type {
  Recommendation,
  MovieCatalogItem,
  PlaybackState,
  UserSessionItem,
  UserProfile,
  WifiAccessPointProfile,
} from "../api/data/schema";

// ==========================================
// 🚀 COSMOS DB INITIALIZATION
// ==========================================

// Default targets the emulator's host-mapped port from docker-compose.yml (9900:8081); overridden inside the cosmos-api container.
const CONNECTION_STRING: string =
  process.env.COSMOS_CONNECTION_STRING ||
  "AccountEndpoint=http://localhost:9900/;AccountKey=C2y6yDjf5/R+ob0N8A7Cgv30VRDJIWEHLM+4QDU5DE2nQ9nDuVTqobD4b8mGGyPMbIZnqyMsEcaGQy67XIw/Jw==";
const DATABASE_ID: string = "EntertainmentSystemDB";

const client: CosmosClient = new CosmosClient(CONNECTION_STRING);
const database: Database = client.database(DATABASE_ID);

// Exported so service layers can build their own generic cached point-reads/queries
export const catalogContainer: Container = database.container("movieCatalog");
export const sessionContainer: Container = database.container("userSessions");
export const usersContainer: Container = database.container("users");
export const wifiAccessPointsContainer: Container =
  database.container("wifiAccessPoints");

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
  try {
    // Read the document using our typed schema interface
    const { resource: movie } = await catalogContainer
      .item(movieId, genre)
      .read<MovieCatalogItem>();

    if (!movie) {
      console.warn(
        `⚠️ Movie with ID "${movieId}" not found in partition "${genre}".`,
      );
      return [];
    }

    console.log(`🎬 Found recommendations for: "${movie.title}"`);
    return movie.recommendations || [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    console.error("❌ Failed to fetch recommendations:", error.message);
    throw error;
  }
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
  try {
    // Explicitly define the patch patch operation array
    const operations: PatchOperation[] = [
      {
        op: "set",
        path: "/currentPlayback",
        value: {
          movieId: movieId,
          lastPositionSeconds: positionSeconds,
          updatedAt: new Date().toISOString(),
        } as PlaybackState,
      },
    ];

    // Execute patch requiring the user's item ID and their deploymentId partition key
    const { resource: updatedSession } = await sessionContainer
      .item(userId, deploymentId)
      .patch<UserSessionItem>({ operations });

    console.log(
      `⏱️ Updated timestamp for user ${userId} on deployment ${deploymentId} to ${positionSeconds}s`,
    );
    return updatedSession;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    console.error("❌ Failed to patch playback timestamp:", error.message);
    throw error;
  }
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
  const { genre, search, limit } = options;
  const conditions: string[] = [];
  const parameters: { name: string; value: string | number }[] = [];

  if (genre) {
    conditions.push("c.genre = @genre");
    parameters.push({ name: "@genre", value: genre });
  }
  if (search) {
    conditions.push("CONTAINS(LOWER(c.title), @search)");
    parameters.push({ name: "@search", value: search.toLowerCase() });
  }

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";
  const limitClause = limit ? " OFFSET 0 LIMIT @limit" : "";
  if (limit) {
    parameters.push({ name: "@limit", value: limit });
  }
  const query = {
    query: `SELECT * FROM c ${whereClause} ORDER BY c.releaseDate DESC${limitClause}`,
    parameters,
  };

  const { resources } = await catalogContainer.items
    .query<MovieCatalogItem>(query)
    .fetchAll();
  return resources;
}

export async function createMovie(movie: MovieCatalogItem) {
  const { resource } = await catalogContainer.items.create(movie);
  return resource;
}

export async function updateMovie(movie: MovieCatalogItem) {
  const { resource } = await catalogContainer
    .item(movie.id, movie.genre)
    .replace(movie);
  return resource;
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
  const query = {
    query:
      "SELECT * FROM c WHERE c.genre = @genre ORDER BY c.releaseDate DESC OFFSET @offset LIMIT @limit",
    parameters: [
      { name: "@genre", value: genre },
      { name: "@offset", value: (page - 1) * pageSize },
      { name: "@limit", value: pageSize + 1 },
    ],
  };

  const { resources } = await catalogContainer.items
    .query<MovieCatalogItem>(query)
    .fetchAll();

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
  const { resource } = await catalogContainer
    .item(movieId, genre)
    .read<MovieCatalogItem>();
  return resource;
}

/**
 * 5. Get a User Session (point read using its deploymentId partition key)
 */
export async function getSession(
  userId: string,
  deploymentId: string,
): Promise<UserSessionItem | undefined> {
  const { resource } = await sessionContainer
    .item(userId, deploymentId)
    .read<UserSessionItem>();
  return resource;
}

/**
 * 6. Update a Session's Wi-Fi Status (e.g. authenticated/unauthenticated/throttled)
 */
export async function updateWifiStatus(
  deploymentId: string,
  userId: string,
  wifiStatus: UserSessionItem["wifiStatus"],
): Promise<UserSessionItem | undefined> {
  const operations: PatchOperation[] = [
    { op: "set", path: "/wifiStatus", value: wifiStatus },
  ];
  const { resource: updatedSession } = await sessionContainer
    .item(userId, deploymentId)
    .patch<UserSessionItem>({ operations });
  return updatedSession;
}

/**
 * 7. Get a User Profile (point read, partitioned by its own id)
 */
export async function getUserProfile(
  userId: string,
): Promise<UserProfile | undefined> {
  const { resource } = await usersContainer
    .item(userId, userId)
    .read<UserProfile>();
  return resource;
}

/**
 * 8. Get a Wi-Fi Access Point's cached routing profile (nearest media server)
 */
export async function getWifiAccessPoint(
  apId: string,
  deploymentId: string,
): Promise<WifiAccessPointProfile | undefined> {
  const { resource } = await wifiAccessPointsContainer
    .item(apId, deploymentId)
    .read<WifiAccessPointProfile>();
  return resource;
}
