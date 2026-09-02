import { Container, CosmosClient } from "@azure/cosmos";
import type {
  MovieCatalogItem,
  UserProfile,
  WifiAccessPointProfile,
} from "./api/data/schema";

// Replace with your actual Azure Cosmos DB connection details or local emulator string
const CONNECTION_STRING =
  process.env.COSMOS_CONNECTION_STRING ||
  "AccountEndpoint=http://localhost:8081/;AccountKey=C2y6yDjf5/R+ob0N8A7Cgv30VRDJIWEHLM+4QDU5DE2nQ9nDuVTqobD4b8mGGyPMbIZnqyMsEcaGQy67XIw/Jw==";
const DATABASE_ID = "EntertainmentSystemDB";
const MOVIE_COUNT = 1000;
const FORCE_RESEED = process.env.FORCE_RESEED === "true";
const GENRES = [
  "Sci-Fi",
  "Drama",
  "Action",
  "Comedy",
  "Horror",
  "Romance",
  "Animation",
  "Thriller",
  "Fantasy",
  "Documentary",
];
const SEED_CONCURRENCY = 25;
// Placeholder shared video streamed by the simulated media server (docker-compose service "media-server").
// Swap for a real hosted video URL when available; all seeded movies point at the same file for this POC.
const PLACEHOLDER_VIDEO_URL =
  process.env.PLACEHOLDER_VIDEO_URL || "http://localhost:8082/sample.mp4";

const client = new CosmosClient(CONNECTION_STRING);

function buildMovie(index: number): MovieCatalogItem {
  const id = `movie_${String(index).padStart(4, "0")}`;
  const genre = GENRES[index % GENRES.length];
  const recMovieIndex = ((index + GENRES.length - 1) % MOVIE_COUNT) + 1;

  return {
    id,
    title: `${genre} Feature Film ${index}`,
    genre,
    durationMinutes: 80 + (index % 60),
    videoUrl: PLACEHOLDER_VIDEO_URL,
    posterUrl: "https://edge.local",
    description: `A ${genre.toLowerCase()} story, entry #${index} in the inflight catalog.`,
    tags: [genre.toLowerCase()],
    recommendations: [
      {
        movieId: `movie_${String(recMovieIndex).padStart(4, "0")}`,
        title: `${genre} Feature Film ${recMovieIndex}`,
      },
    ],
    _ts: 0,
  };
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

async function getItemCount(container: Container): Promise<number> {
  const { resources } = await container.items
    .query<number>("SELECT VALUE COUNT(1) FROM c")
    .fetchAll();

  return resources[0] ?? 0;
}

async function seedIfMissing<T extends object>(
  label: string,
  container: Container,
  expectedCount: number,
  items: T[],
  upsert: (item: T) => Promise<unknown>,
) {
  const existingCount = await getItemCount(container);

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

async function initializeDatabase() {
  console.log("🎬 Initializing Cosmos DB Layer...");

  try {
    // 1. Create Database
    const { database } = await client.databases.createIfNotExists({
      id: DATABASE_ID,
    });
    console.log(`✅ Database validated: "${database.id}"`);

    // 2. Create Movie Catalog Container
    const { container: catalogContainer } =
      await database.containers.createIfNotExists({
        id: "movieCatalog",
        partitionKey: { paths: ["/genre"] },
      });
    console.log(
      `📦 Container validated: "${catalogContainer.id}" (Partition: /genre)`,
    );

    // 3. Create User Sessions Container (With Native TTL enabled)
    const { container: sessionContainer } =
      await database.containers.createIfNotExists({
        id: "userSessions",
        partitionKey: { paths: ["/deploymentId"] },
        defaultTtl: -1, // Enables TTL capability on the container level
      });
    console.log(
      `📦 Container validated: "${sessionContainer.id}" (Partition: /deploymentId, TTL enabled)`,
    );

    // 4. Create Users Container
    const { container: usersContainer } =
      await database.containers.createIfNotExists({
        id: "users",
        partitionKey: { paths: ["/id"] },
      });
    console.log(
      `📦 Container validated: "${usersContainer.id}" (Partition: /id)`,
    );

    // 5. Create Wi-Fi Access Points Container
    const { container: wifiAccessPointsContainer } =
      await database.containers.createIfNotExists({
        id: "wifiAccessPoints",
        partitionKey: { paths: ["/deploymentId"] },
      });
    console.log(
      `📦 Container validated: "${wifiAccessPointsContainer.id}" (Partition: /deploymentId)`,
    );

    // 6. Seed Wi-Fi Access Points when the persisted volume is empty or incomplete
    await seedIfMissing(
      "wifi access points",
      wifiAccessPointsContainer,
      SAMPLE_WIFI_ACCESS_POINTS.length,
      SAMPLE_WIFI_ACCESS_POINTS,
      (ap) => wifiAccessPointsContainer.items.upsert(ap),
    );

    // 7. Seed Users when the persisted volume is empty or incomplete
    await seedIfMissing(
      "users",
      usersContainer,
      SAMPLE_USERS.length,
      SAMPLE_USERS,
      (user) => usersContainer.items.upsert(user),
    );

    // 8. Seed Movie Catalog when the persisted volume is empty or incomplete
    const movies = Array.from({ length: MOVIE_COUNT }, (_, i) =>
      buildMovie(i + 1),
    );
    await seedIfMissing(
      "movies",
      catalogContainer,
      MOVIE_COUNT,
      movies,
      (movie) => catalogContainer.items.upsert(movie),
    );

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
