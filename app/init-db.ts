import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { parse } from "csv-parse";
import type {
  UserProfile,
  UserSessionItem,
  WifiAccessPointProfile,
} from "./api/data/schema";
import { buildMovie, parseMovieRow } from "./lib/movie-seed-mapper";
import { buildSeedAuthUsers } from "./lib/seed-auth-users";
import {
  planMovieSeed,
  seedMovies,
  type SeedLogger,
  type SourceFingerprint,
} from "./lib/seed-runner";
import {
  prepareCosmosTarget,
  prepareMongoTarget,
  type PreparedSeedTarget,
  type SampleData,
} from "./lib/seed-targets";

const MONGO_CONNECTION_STRING = process.env.MONGO_CONNECTION_STRING?.trim();
const MONGO_DATABASE_ID = process.env.MONGO_DATABASE ?? "EntertainmentSystemDB";
const COSMOS_CONNECTION_STRING = process.env.COSMOS_CONNECTION_STRING?.trim();
const COSMOS_DATABASE_ID =
  process.env.COSMOS_DATABASE ?? "EntertainmentSystemDB";
const SESSION_TTL_SECONDS = 7_200;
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
const MEDIA_SERVER_URL =
  process.env.MEDIA_SERVER_URL || "https://localhost:8092";
const PLACEHOLDER_VIDEO_URL =
  process.env.PLACEHOLDER_VIDEO_URL || `${MEDIA_SERVER_URL}/sample-video.mov`;

const logger: SeedLogger = {
  info: (message) => console.log(message),
  warn: (message) => console.warn(message),
  error: (message) => console.error(message),
};

const SAMPLE_DATA: SampleData = {
  sessionTtlSeconds: SESSION_TTL_SECONDS,
  wifiAccessPoints: [
    {
      id: "ap_001",
      deploymentId: "fleet_bus_8821",
      apId: "ap_001",
      nearestMediaServerUrl: MEDIA_SERVER_URL,
    },
    {
      id: "ap_002",
      deploymentId: "fleet_bus_8821",
      apId: "ap_002",
      nearestMediaServerUrl: MEDIA_SERVER_URL,
    },
  ] satisfies WifiAccessPointProfile[],
  users: [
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
  ] satisfies UserProfile[],
  userSessions: [
    {
      id: "user_001",
      deploymentId: "fleet_bus_8821",
      macAddress: "AA:BB:CC:DD:EE:01",
      wifiStatus: "authenticated",
      dataUsedBytes: 524288000,
      allocatedTimeSeconds: 7200,
      currentPlayback: {
        movieId: "movie_11",
        lastPositionSeconds: 1420,
        updatedAt: new Date().toISOString(),
      },
      ttl: 7200,
    },
  ] satisfies UserSessionItem[],
};

async function prepareTargets(): Promise<PreparedSeedTarget[]> {
  const sample: SampleData = {
    ...SAMPLE_DATA,
    authUsers: await buildSeedAuthUsers(process.env, logger.warn),
  };
  const candidates: [
    string,
    string | undefined,
    () => Promise<PreparedSeedTarget>,
  ][] = [
    [
      "mongo",
      MONGO_CONNECTION_STRING,
      () =>
        prepareMongoTarget(MONGO_CONNECTION_STRING!, MONGO_DATABASE_ID, sample),
    ],
    [
      "cosmos",
      COSMOS_CONNECTION_STRING,
      () =>
        prepareCosmosTarget(
          COSMOS_CONNECTION_STRING!,
          COSMOS_DATABASE_ID,
          sample,
        ),
    ],
  ];

  const targets: PreparedSeedTarget[] = [];
  for (const [name, connectionString, prepare] of candidates) {
    if (!connectionString) {
      logger.warn(`⚠️ ${name}: no connection string configured, skipping`);
      continue;
    }
    try {
      logger.info(`📦 ${name}: creating database/collections if missing...`);
      targets.push(await prepare());
      logger.info(
        `✅ ${name}: ready (sample users, sessions, access points seeded)`,
      );
    } catch (error) {
      logger.error(
        `❌ ${name}: unavailable, skipping (${error instanceof Error ? error.message : error})`,
      );
    }
  }
  return targets;
}

async function initializeDatabases() {
  logger.info("🎬 Initializing Mongo + Cosmos data stores...");
  const targets = await prepareTargets();
  let hadFailure = targets.length === 0;

  try {
    if (!existsSync(MOVIE_DATABASE_FILE)) {
      logger.warn(
        `⚠️ Movie CSV not found at "${MOVIE_DATABASE_FILE}", skipping movie seed`,
      );
      return;
    }
    const fingerprint: SourceFingerprint = {
      sourceFile: path.basename(MOVIE_DATABASE_FILE),
      sourceBytes: statSync(MOVIE_DATABASE_FILE).size,
      videoUrl: PLACEHOLDER_VIDEO_URL,
    };

    const seedPlans: {
      target: PreparedSeedTarget;
      resumeFrom: number;
      previousCount: number;
    }[] = [];
    for (const target of targets) {
      const marker = await target.readMarker();
      const plan = planMovieSeed(marker, fingerprint, FORCE_RESEED);
      if (plan.action === "seed") {
        const start =
          plan.resumeFrom > 0
            ? `resuming at CSV row ${plan.resumeFrom.toLocaleString()}`
            : "starting";
        logger.info(`🌱 ${target.name}: movie seed ${start}`);
        seedPlans.push({ target, ...plan });
      } else if (plan.action === "sync-urls" && marker) {
        logger.info(
          `🔗 ${target.name}: syncing video URLs to "${PLACEHOLDER_VIDEO_URL}"...`,
        );
        const updated = await target.syncMediaUrls(PLACEHOLDER_VIDEO_URL);
        await target.writeMarker({
          ...marker,
          videoUrl: PLACEHOLDER_VIDEO_URL,
          updatedAt: new Date().toISOString(),
        });
        logger.info(
          `   🔹 ${target.name}: ${updated.toLocaleString()} movie URLs updated`,
        );
      } else {
        logger.info(
          `   🔹 ${target.name}: movies already seeded (${marker?.movieCount.toLocaleString()} from ${marker?.sourceFile})`,
        );
      }
    }

    if (seedPlans.length > 0) {
      logger.info(`📖 Reading "${MOVIE_DATABASE_FILE}"...`);
      const rows = createReadStream(MOVIE_DATABASE_FILE).pipe(
        parse({ bom: true, columns: true, skip_empty_lines: true, trim: true }),
      );
      const result = await seedMovies(rows, seedPlans, {
        fingerprint,
        logger,
        toMovie: (row) => {
          const source = parseMovieRow(row);
          return source
            ? buildMovie(source, { videoUrl: PLACEHOLDER_VIDEO_URL })
            : undefined;
        },
      });
      logger.info(
        `   🔹 ${result.rowsRead.toLocaleString()} CSV rows read, ${result.skippedRows.toLocaleString()} skipped (no id or explicit content)`,
      );
      hadFailure ||= result.failed.length > 0;
    }
    logger.info("\n🚀 Seed finished.");
  } catch (error) {
    hadFailure = true;
    logger.error(
      `❌ Seed failed: ${error instanceof Error ? error.message : error}`,
    );
  } finally {
    await Promise.all(targets.map((target) => target.close()));
    if (hadFailure) process.exitCode = 1;
  }
}

initializeDatabases().catch((error) => {
  logger.error(
    `❌ Seed crashed: ${error instanceof Error ? error.message : error}`,
  );
  process.exitCode = 1;
});
