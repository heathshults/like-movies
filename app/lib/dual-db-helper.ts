import { Container, CosmosClient, PatchOperation } from "@azure/cosmos";
import { Collection, MongoClient } from "mongodb";
import type {
  Recommendation,
  MovieCatalogItem,
  PlaybackState,
  UserSessionItem,
  UserProfile,
  WifiAccessPointProfile,
} from "../api/data/schema";
import type { CollectionName, DataContext } from "./data-context";

const cosmosConnectionString = process.env.COSMOS_CONNECTION_STRING?.trim();
const mongoConnectionString = process.env.MONGO_CONNECTION_STRING?.trim();
const mongoClient = mongoConnectionString
  ? new MongoClient(mongoConnectionString)
  : undefined;

function requireCollection(
  context: DataContext,
  expected: CollectionName,
): void {
  if (context.collection !== expected) {
    throw new Error(
      `Operation requires collection '${expected}', received '${context.collection}'.`,
    );
  }
}

function getCosmosContainer(context: DataContext): Container {
  if (!cosmosConnectionString) {
    throw new Error(
      "COSMOS_CONNECTION_STRING must be set for the Cosmos backend.",
    );
  }
  const client = new CosmosClient(cosmosConnectionString);
  return client.database(context.database).container(context.collection);
}

function getMongoCollection<T extends object>(
  context: DataContext,
): Collection<T> {
  if (!mongoClient) {
    throw new Error(
      "MONGO_CONNECTION_STRING must be set for the Mongo backend.",
    );
  }
  return mongoClient.db(context.database).collection<T>(context.collection);
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function getMovieRecommendations(
  movieId: string,
  genre: string,
  context: DataContext,
): Promise<Recommendation[]> {
  requireCollection(context, "movieCatalog");
  if (context.store === "mongo") {
    const movie = await getMongoCollection<MovieCatalogItem>(context).findOne({
      id: movieId,
      genre,
    });
    return movie?.recommendations ?? [];
  }
  const { resource: movie } = await getCosmosContainer(context)
    .item(movieId, genre)
    .read<MovieCatalogItem>();
  return movie?.recommendations ?? [];
}

export async function updatePlaybackTimestamp(
  deploymentId: string,
  userId: string,
  movieId: string,
  positionSeconds: number,
  context: DataContext,
): Promise<UserSessionItem | undefined> {
  requireCollection(context, "userSessions");
  const currentPlayback: PlaybackState = {
    movieId,
    lastPositionSeconds: positionSeconds,
    updatedAt: new Date().toISOString(),
  };
  if (context.store === "mongo") {
    await getMongoCollection<UserSessionItem>(context).updateOne(
      { id: userId, deploymentId },
      {
        $set: { currentPlayback },
        $setOnInsert: {
          id: userId,
          deploymentId,
          macAddress: "AA:BB:CC:DD:EE:FF",
          wifiStatus: "authenticated",
          dataUsedBytes: 0,
          allocatedTimeSeconds: 7200,
          ttl: 7200,
        },
      },
      { upsert: true },
    );
  } else {
    const existing = await getSession(userId, deploymentId, context);
    if (!existing) {
      await getCosmosContainer(context).items.create({
        id: userId,
        deploymentId,
        macAddress: "AA:BB:CC:DD:EE:FF",
        wifiStatus: "authenticated",
        dataUsedBytes: 0,
        allocatedTimeSeconds: 7200,
        currentPlayback,
        ttl: 7200,
      });
      return getSession(userId, deploymentId, context);
    }
    const operations: PatchOperation[] = [
      { op: "set", path: "/currentPlayback", value: currentPlayback },
    ];
    await getCosmosContainer(context)
      .item(userId, deploymentId)
      .patch({ operations });
  }
  return getSession(userId, deploymentId, context);
}

export async function listMovies(
  options: { genre?: string; search?: string; limit?: number },
  context: DataContext,
): Promise<MovieCatalogItem[]> {
  requireCollection(context, "movieCatalog");
  if (context.store === "mongo") {
    const filter: Record<string, unknown> = {};
    if (options.genre) filter.genre = options.genre;
    if (options.search) {
      filter.title = { $regex: escapeRegex(options.search), $options: "i" };
    }
    let cursor = getMongoCollection<MovieCatalogItem>(context)
      .find(filter)
      .sort({ releaseDate: -1 });
    if (options.limit) cursor = cursor.limit(options.limit);
    return cursor.toArray();
  }

  const conditions: string[] = [];
  const parameters: { name: string; value: string | number }[] = [];
  if (options.genre) {
    conditions.push("c.genre = @genre");
    parameters.push({ name: "@genre", value: options.genre });
  }
  if (options.search) {
    conditions.push("CONTAINS(LOWER(c.title), @search)");
    parameters.push({ name: "@search", value: options.search.toLowerCase() });
  }
  if (options.limit) parameters.push({ name: "@limit", value: options.limit });
  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";
  const limitClause = options.limit ? " OFFSET 0 LIMIT @limit" : "";
  const { resources } = await getCosmosContainer(context)
    .items.query<MovieCatalogItem>({
      query: `SELECT * FROM c ${whereClause} ORDER BY c.releaseDate DESC${limitClause}`,
      parameters,
    })
    .fetchAll();
  return resources;
}

export async function createMovie(
  movie: MovieCatalogItem,
  context: DataContext,
): Promise<MovieCatalogItem> {
  requireCollection(context, "movieCatalog");
  if (context.store === "mongo") {
    await getMongoCollection<MovieCatalogItem>(context).insertOne(movie);
  } else {
    await getCosmosContainer(context).items.create(movie);
  }
  return movie;
}

export async function updateMovie(
  movie: MovieCatalogItem,
  context: DataContext,
): Promise<MovieCatalogItem> {
  requireCollection(context, "movieCatalog");
  if (context.store === "mongo") {
    await getMongoCollection<MovieCatalogItem>(context).replaceOne(
      { id: movie.id, genre: movie.genre },
      movie,
    );
  } else {
    await getCosmosContainer(context)
      .item(movie.id, movie.genre)
      .replace(movie);
  }
  return movie;
}

export async function listMoviesByGenrePage(
  genre: string,
  page: number,
  pageSize: number,
  context: DataContext,
): Promise<{ items: MovieCatalogItem[]; hasMore: boolean }> {
  requireCollection(context, "movieCatalog");
  if (context.store === "mongo") {
    const resources = await getMongoCollection<MovieCatalogItem>(context)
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

  const { resources } = await getCosmosContainer(context)
    .items.query<MovieCatalogItem>({
      query:
        "SELECT * FROM c WHERE c.genre = @genre ORDER BY c.releaseDate DESC OFFSET @offset LIMIT @limit",
      parameters: [
        { name: "@genre", value: genre },
        { name: "@offset", value: (page - 1) * pageSize },
        { name: "@limit", value: pageSize + 1 },
      ],
    })
    .fetchAll();
  return {
    items: resources.slice(0, pageSize),
    hasMore: resources.length > pageSize,
  };
}

export async function getMovieById(
  movieId: string,
  genre: string,
  context: DataContext,
): Promise<MovieCatalogItem | undefined> {
  requireCollection(context, "movieCatalog");
  if (context.store === "mongo") {
    return (
      (await getMongoCollection<MovieCatalogItem>(context).findOne({
        id: movieId,
        genre,
      })) ?? undefined
    );
  }
  const { resource } = await getCosmosContainer(context)
    .item(movieId, genre)
    .read<MovieCatalogItem>();
  return resource;
}

export async function getSession(
  userId: string,
  deploymentId: string,
  context: DataContext,
): Promise<UserSessionItem | undefined> {
  requireCollection(context, "userSessions");
  if (context.store === "mongo") {
    return (
      (await getMongoCollection<UserSessionItem>(context).findOne({
        id: userId,
        deploymentId,
      })) ?? undefined
    );
  }
  const { resource } = await getCosmosContainer(context)
    .item(userId, deploymentId)
    .read<UserSessionItem>();
  return resource;
}

export async function updateWifiStatus(
  deploymentId: string,
  userId: string,
  wifiStatus: UserSessionItem["wifiStatus"],
  context: DataContext,
): Promise<UserSessionItem | undefined> {
  requireCollection(context, "userSessions");
  if (context.store === "mongo") {
    await getMongoCollection<UserSessionItem>(context).updateOne(
      { id: userId, deploymentId },
      {
        $set: { wifiStatus },
        $setOnInsert: {
          id: userId,
          deploymentId,
          macAddress: "AA:BB:CC:DD:EE:FF",
          dataUsedBytes: 0,
          allocatedTimeSeconds: 7200,
          ttl: 7200,
        },
      },
      { upsert: true },
    );
  } else {
    const existing = await getSession(userId, deploymentId, context);
    if (!existing) {
      await getCosmosContainer(context).items.create({
        id: userId,
        deploymentId,
        macAddress: "AA:BB:CC:DD:EE:FF",
        wifiStatus,
        dataUsedBytes: 0,
        allocatedTimeSeconds: 7200,
        ttl: 7200,
      });
      return getSession(userId, deploymentId, context);
    }
    await getCosmosContainer(context)
      .item(userId, deploymentId)
      .patch({
        operations: [{ op: "set", path: "/wifiStatus", value: wifiStatus }],
      });
  }
  return getSession(userId, deploymentId, context);
}

export async function getUserProfile(
  userId: string,
  context: DataContext,
): Promise<UserProfile | undefined> {
  requireCollection(context, "users");
  if (context.store === "mongo") {
    return (
      (await getMongoCollection<UserProfile>(context).findOne({
        id: userId,
      })) ?? undefined
    );
  }
  const { resource } = await getCosmosContainer(context)
    .item(userId, userId)
    .read<UserProfile>();
  return resource;
}

export async function getWifiAccessPoint(
  apId: string,
  deploymentId: string,
  context: DataContext,
): Promise<WifiAccessPointProfile | undefined> {
  requireCollection(context, "wifiAccessPoints");
  if (context.store === "mongo") {
    return (
      (await getMongoCollection<WifiAccessPointProfile>(context).findOne({
        id: apId,
        deploymentId,
      })) ?? undefined
    );
  }
  const { resource } = await getCosmosContainer(context)
    .item(apId, deploymentId)
    .read<WifiAccessPointProfile>();
  return resource;
}
