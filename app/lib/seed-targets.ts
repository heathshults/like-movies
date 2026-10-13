import type {
  Container,
  Database,
  JSONObject,
  OperationInput,
} from "@azure/cosmos";
import { BulkOperationType } from "@azure/cosmos";
import type { Db, MongoClient } from "mongodb";
import type {
  MovieCatalogItem,
  UserProfile,
  UserSessionItem,
  WifiAccessPointProfile,
} from "../api/data/schema";
import { createCosmosClient, createMongoClient } from "./db-clients";
import type { UserRecord } from "./auth/users";
import {
  MOVIE_SEED_MARKER_ID,
  type SeedMarker,
  type SeedTarget,
} from "./seed-runner";

export interface SampleData {
  wifiAccessPoints: WifiAccessPointProfile[];
  users: UserProfile[];
  userSessions: UserSessionItem[];
  sessionTtlSeconds: number;
  /** Accounts that can sign in (with roles and password hashes); Cosmos only. */
  authUsers?: UserRecord[];
}

export interface PreparedSeedTarget extends SeedTarget {
  close(): Promise<void>;
}

const SEED_STATUS_COLLECTION = "seedStatus";

export async function prepareMongoTarget(
  connectionString: string,
  databaseId: string,
  sample: SampleData,
): Promise<PreparedSeedTarget> {
  const client: MongoClient = createMongoClient(connectionString);
  try {
    const database: Db = client.db(databaseId);
    await database.command({ ping: 1 });

    const existing = new Set(
      (await database.listCollections({}, { nameOnly: true }).toArray()).map(
        (collection) => collection.name,
      ),
    );
    for (const name of [
      "movieCatalog",
      "userSessions",
      "users",
      "wifiAccessPoints",
      SEED_STATUS_COLLECTION,
    ]) {
      if (!existing.has(name)) await database.createCollection(name);
    }

    const movies = database.collection<MovieCatalogItem>("movieCatalog");
    const sessions = database.collection<UserSessionItem>("userSessions");
    const users = database.collection<UserProfile>("users");
    const accessPoints =
      database.collection<WifiAccessPointProfile>("wifiAccessPoints");
    const seedStatus = database.collection<SeedMarker>(SEED_STATUS_COLLECTION);

    // The id index keeps 1M+ upserts-by-id from turning into collection scans.
    await movies.createIndex({ id: 1 });
    await movies.createIndex({ genre: 1, releaseDate: -1 });
    await movies.createIndex({ releaseDate: -1 });
    await sessions.createIndex({ id: 1, deploymentId: 1 });

    await Promise.all([
      ...sample.wifiAccessPoints.map((ap) =>
        accessPoints.replaceOne(
          { id: ap.id, deploymentId: ap.deploymentId },
          ap,
          {
            upsert: true,
          },
        ),
      ),
      ...sample.users.map((user) =>
        users.updateOne(
          { id: user.id },
          { $setOnInsert: user },
          { upsert: true },
        ),
      ),
      ...sample.userSessions.map((session) =>
        sessions.updateOne(
          { id: session.id, deploymentId: session.deploymentId },
          { $setOnInsert: session },
          { upsert: true },
        ),
      ),
    ]);

    return {
      name: "mongo",
      async readMarker() {
        return (
          (await seedStatus.findOne(
            { id: MOVIE_SEED_MARKER_ID },
            { projection: { _id: 0 } },
          )) ?? undefined
        );
      },
      async writeMarker(marker) {
        await seedStatus.replaceOne({ id: marker.id }, marker, {
          upsert: true,
        });
      },
      async writeMovies(batch) {
        await movies.bulkWrite(
          batch.map((movie) => ({
            replaceOne: {
              filter: { id: movie.id },
              replacement: movie,
              upsert: true,
            },
          })),
          { ordered: false },
        );
      },
      async syncMediaUrls(videoUrl) {
        const result = await movies.updateMany(
          { videoUrl: { $ne: videoUrl } },
          { $set: { videoUrl } },
        );
        return result.modifiedCount;
      },
      close: () => client.close(),
    };
  } catch (error) {
    await client.close();
    throw error;
  }
}

async function ensureContainer(
  database: Database,
  id: string,
  partitionKeyPath: string,
  defaultTtl?: number,
): Promise<Container> {
  const { container } = await database.containers.createIfNotExists({
    id,
    partitionKey: { paths: [partitionKeyPath] },
    ...(defaultTtl ? { defaultTtl } : {}),
  });
  if (defaultTtl) {
    const { resource } = await container.read();
    if (resource && resource.defaultTtl !== defaultTtl) {
      await container.replace({ ...resource, defaultTtl });
    }
  }
  return container;
}

async function createIfMissing(container: Container, item: object) {
  try {
    await container.items.create(item);
  } catch (error) {
    if ((error as { code?: number }).code !== 409) throw error;
  }
}

const COSMOS_SYSTEM_FIELDS = new Set([
  "_rid",
  "_self",
  "_etag",
  "_attachments",
  "_ts",
]);

function stripCosmosMetadata(resource: Record<string, unknown>): SeedMarker {
  return Object.fromEntries(
    Object.entries(resource).filter(([key]) => !COSMOS_SYSTEM_FIELDS.has(key)),
  ) as unknown as SeedMarker;
}

export async function prepareCosmosTarget(
  connectionString: string,
  databaseId: string,
  sample: SampleData,
): Promise<PreparedSeedTarget> {
  const client = createCosmosClient(connectionString);
  try {
    const { database } = await client.databases.createIfNotExists({
      id: databaseId,
    });
    const movies = await ensureContainer(database, "movieCatalog", "/genre");
    const sessions = await ensureContainer(
      database,
      "userSessions",
      "/deploymentId",
      sample.sessionTtlSeconds,
    );
    const users = await ensureContainer(database, "users", "/id");
    const accessPoints = await ensureContainer(
      database,
      "wifiAccessPoints",
      "/deploymentId",
    );
    const seedStatus = await ensureContainer(
      database,
      SEED_STATUS_COLLECTION,
      "/id",
    );

    await Promise.all([
      ...sample.wifiAccessPoints.map((ap) => accessPoints.items.upsert(ap)),
      ...sample.users.map((user) => createIfMissing(users, user)),
      ...(sample.authUsers ?? []).map((user) => createIfMissing(users, user)),
      ...sample.userSessions.map((session) =>
        createIfMissing(sessions, session),
      ),
    ]);

    return {
      name: "cosmos",
      async readMarker() {
        const { resource } = await seedStatus
          .item(MOVIE_SEED_MARKER_ID, MOVIE_SEED_MARKER_ID)
          .read<Record<string, unknown>>();
        return resource ? stripCosmosMetadata(resource) : undefined;
      },
      async writeMarker(marker) {
        await seedStatus.items.upsert(marker);
      },
      async writeMovies(batch) {
        const operations: OperationInput[] = batch.map((movie) => ({
          operationType: BulkOperationType.Upsert,
          partitionKey: movie.genre,
          resourceBody: movie as unknown as JSONObject,
        }));
        const results = await movies.items.executeBulkOperations(operations);
        const failures = results.filter(
          (result) =>
            result.error || (result.response?.statusCode ?? 500) >= 400,
        );
        if (failures.length > 0) {
          const sample =
            failures[0].error?.message ?? failures[0].response?.statusCode;
          throw new Error(
            `${failures.length}/${batch.length} Cosmos upserts failed (first: ${sample})`,
          );
        }
      },
      async syncMediaUrls(videoUrl) {
        const iterator = movies.items.query<{ id: string; genre: string }>({
          query: "SELECT c.id, c.genre FROM c WHERE c.videoUrl != @videoUrl",
          parameters: [{ name: "@videoUrl", value: videoUrl }],
        });
        let updated = 0;
        while (iterator.hasMoreResults()) {
          const { resources } = await iterator.fetchNext();
          await Promise.all(
            resources.map((movie) =>
              movies.item(movie.id, movie.genre).patch({
                operations: [{ op: "set", path: "/videoUrl", value: videoUrl }],
              }),
            ),
          );
          updated += resources.length;
        }
        return updated;
      },
      close: () => {
        client.dispose();
        return Promise.resolve();
      },
    };
  } catch (error) {
    client.dispose();
    throw error;
  }
}
