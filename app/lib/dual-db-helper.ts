import { Container, CosmosClient, PatchOperation } from "@azure/cosmos";
import { Collection, MongoClient } from "mongodb";
import { createCosmosClient, createMongoClient } from "./db-clients";
import { PLACEHOLDER_POSTER_PREFIX } from "./poster";
import { StoreNotConfiguredError, withStoreFallback } from "./store-health";
import type {
  Recommendation,
  MovieCatalogItem,
  PlaybackState,
  UserSessionItem,
  UserProfile,
  WifiAccessPointProfile,
} from "../api/data/schema";
import type { CollectionName, DataContext, DataStore } from "./data-context";

const cosmosConnectionString = process.env.COSMOS_CONNECTION_STRING?.trim();
const mongoConnectionString = process.env.MONGO_CONNECTION_STRING?.trim();
const mongoClient: MongoClient | undefined = mongoConnectionString
  ? createMongoClient(mongoConnectionString)
  : undefined;
const cosmosClient: CosmosClient | undefined = cosmosConnectionString
  ? createCosmosClient(cosmosConnectionString)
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
  if (!cosmosClient) {
    throw new StoreNotConfiguredError(
      "COSMOS_CONNECTION_STRING must be set for the Cosmos backend.",
    );
  }
  return cosmosClient.database(context.database).container(context.collection);
}

function getMongoCollection<T extends object>(
  context: DataContext,
): Collection<T> {
  if (!mongoClient) {
    throw new StoreNotConfiguredError(
      "MONGO_CONNECTION_STRING must be set for the Mongo backend.",
    );
  }
  return mongoClient.db(context.database).collection<T>(context.collection);
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function getMovieRecommendationsImpl(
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

async function updatePlaybackTimestampImpl(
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
    const existing = await getSessionImpl(userId, deploymentId, context);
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
      return getSessionImpl(userId, deploymentId, context);
    }
    const operations: PatchOperation[] = [
      { op: "set", path: "/currentPlayback", value: currentPlayback },
    ];
    await getCosmosContainer(context)
      .item(userId, deploymentId)
      .patch({ operations });
  }
  return getSessionImpl(userId, deploymentId, context);
}

export const MAX_LIST_LIMIT = 500;

async function listMoviesImpl(
  options: { genre?: string; search?: string; limit?: number },
  context: DataContext,
): Promise<MovieCatalogItem[]> {
  requireCollection(context, "movieCatalog");
  // Never return an unbounded result: the catalog is >1M documents.
  const limit = Math.min(
    Math.max(1, Math.floor(options.limit ?? MAX_LIST_LIMIT)),
    MAX_LIST_LIMIT,
  );
  if (context.store === "mongo") {
    const filter: Record<string, unknown> = {};
    if (options.genre) filter.genre = options.genre;
    if (options.search) {
      filter.title = { $regex: escapeRegex(options.search), $options: "i" };
    }
    return getMongoCollection<MovieCatalogItem>(context)
      .find(filter)
      .sort({ releaseDate: -1 })
      .limit(limit)
      .toArray();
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
  parameters.push({ name: "@limit", value: limit });
  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";
  const { resources } = await getCosmosContainer(context)
    .items.query<MovieCatalogItem>({
      query: `SELECT * FROM c ${whereClause} ORDER BY c.releaseDate DESC OFFSET 0 LIMIT @limit`,
      parameters,
    })
    .fetchAll();
  return resources;
}

async function createMovieImpl(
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

async function updateMovieImpl(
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

async function listMoviesByGenrePageImpl(
  genre: string,
  page: number,
  pageSize: number,
  context: DataContext,
  posterOnly = false,
): Promise<{ items: MovieCatalogItem[]; hasMore: boolean }> {
  requireCollection(context, "movieCatalog");
  if (context.store === "mongo") {
    const filter = posterOnly
      ? {
          genre,
          posterUrl: { $not: new RegExp(`^${PLACEHOLDER_POSTER_PREFIX}`) },
        }
      : { genre };
    const resources = await getMongoCollection<MovieCatalogItem>(context)
      .find(filter)
      .sort({ releaseDate: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize + 1)
      .toArray();
    return {
      items: resources.slice(0, pageSize),
      hasMore: resources.length > pageSize,
    };
  }

  const posterClause = posterOnly
    ? " AND NOT STARTSWITH(c.posterUrl, @posterPrefix)"
    : "";
  const { resources } = await getCosmosContainer(context)
    .items.query<MovieCatalogItem>({
      query: `SELECT * FROM c WHERE c.genre = @genre${posterClause} ORDER BY c.releaseDate DESC OFFSET @offset LIMIT @limit`,
      parameters: [
        { name: "@genre", value: genre },
        ...(posterOnly
          ? [{ name: "@posterPrefix", value: PLACEHOLDER_POSTER_PREFIX }]
          : []),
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

async function getMovieByIdImpl(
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

async function getSessionImpl(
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

async function updateWifiStatusImpl(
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
    const existing = await getSessionImpl(userId, deploymentId, context);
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
      return getSessionImpl(userId, deploymentId, context);
    }
    await getCosmosContainer(context)
      .item(userId, deploymentId)
      .patch({
        operations: [{ op: "set", path: "/wifiStatus", value: wifiStatus }],
      });
  }
  return getSessionImpl(userId, deploymentId, context);
}

async function getUserProfileImpl(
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

async function getWifiAccessPointImpl(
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

export const getMovieRecommendations = (
  movieId: string,
  genre: string,
  context: DataContext,
) =>
  withStoreFallback(context, (ctx) =>
    getMovieRecommendationsImpl(movieId, genre, ctx),
  );

export const updatePlaybackTimestamp = (
  deploymentId: string,
  userId: string,
  movieId: string,
  positionSeconds: number,
  context: DataContext,
) =>
  withStoreFallback(context, (ctx) =>
    updatePlaybackTimestampImpl(
      deploymentId,
      userId,
      movieId,
      positionSeconds,
      ctx,
    ),
  );

export const listMovies = (
  options: { genre?: string; search?: string; limit?: number },
  context: DataContext,
) => withStoreFallback(context, (ctx) => listMoviesImpl(options, ctx));

export const createMovie = (movie: MovieCatalogItem, context: DataContext) =>
  withStoreFallback(context, (ctx) => createMovieImpl(movie, ctx));

export const updateMovie = (movie: MovieCatalogItem, context: DataContext) =>
  withStoreFallback(context, (ctx) => updateMovieImpl(movie, ctx));

export const listMoviesByGenrePage = (
  genre: string,
  page: number,
  pageSize: number,
  context: DataContext,
  posterOnly = false,
) =>
  withStoreFallback(context, (ctx) =>
    listMoviesByGenrePageImpl(genre, page, pageSize, ctx, posterOnly),
  );

export const getMovieById = (
  movieId: string,
  genre: string,
  context: DataContext,
) => withStoreFallback(context, (ctx) => getMovieByIdImpl(movieId, genre, ctx));

export const getSession = (
  userId: string,
  deploymentId: string,
  context: DataContext,
) =>
  withStoreFallback(context, (ctx) =>
    getSessionImpl(userId, deploymentId, ctx),
  );

export const updateWifiStatus = (
  deploymentId: string,
  userId: string,
  wifiStatus: UserSessionItem["wifiStatus"],
  context: DataContext,
) =>
  withStoreFallback(context, (ctx) =>
    updateWifiStatusImpl(deploymentId, userId, wifiStatus, ctx),
  );

export const getUserProfile = (userId: string, context: DataContext) =>
  withStoreFallback(context, (ctx) => getUserProfileImpl(userId, ctx));

export const getWifiAccessPoint = (
  apId: string,
  deploymentId: string,
  context: DataContext,
) =>
  withStoreFallback(context, (ctx) =>
    getWifiAccessPointImpl(apId, deploymentId, ctx),
  );

/** Lightweight reachability check used by the health endpoint. */
export async function pingStore(store: DataStore, database: string) {
  if (store === "mongo") {
    if (!mongoClient)
      throw new StoreNotConfiguredError("Mongo not configured.");
    await mongoClient.db(database).command({ ping: 1 });
    return;
  }
  if (!cosmosClient)
    throw new StoreNotConfiguredError("Cosmos not configured.");
  await cosmosClient.database(database).read();
}
