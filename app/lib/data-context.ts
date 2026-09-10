import type { NextRequest } from "next/server";

export const COLLECTION_NAMES = [
  "movieCatalog",
  "userSessions",
  "users",
  "wifiAccessPoints",
] as const;

export type CollectionName = (typeof COLLECTION_NAMES)[number];
export type DataStore = "cosmos" | "mongo";

export interface DataContext {
  store: DataStore;
  database: string;
  collection: CollectionName;
}

const DEFAULT_DATABASE = "EntertainmentSystemDB";

function readValue(
  request: NextRequest,
  body: Record<string, unknown> | undefined,
  header: string,
  bodyField: string,
) {
  const headerValue = request.headers.get(header);
  if (headerValue?.trim()) return headerValue.trim();
  const bodyValue = body?.[bodyField];
  return typeof bodyValue === "string" && bodyValue.trim()
    ? bodyValue.trim()
    : undefined;
}

function validateDatabaseName(database: string) {
  if (!/^[A-Za-z0-9_-]{1,63}$/.test(database)) {
    throw new Error("Invalid database name.");
  }
  return database;
}

function validateCollectionName(collection: string): CollectionName {
  if (!COLLECTION_NAMES.includes(collection as CollectionName)) {
    throw new Error("Unsupported collection name.");
  }
  return collection as CollectionName;
}

export function getDataContext(
  request: NextRequest,
  body?: Record<string, unknown>,
  defaultCollection: CollectionName = "movieCatalog",
): DataContext {
  const requestedStore = readValue(request, body, "x-data-store", "dataStore");
  const store = requestedStore ?? process.env.DATA_STORE ?? "mongo";
  if (store !== "cosmos" && store !== "mongo") {
    throw new Error("Data store must be 'cosmos' or 'mongo'.");
  }

  const database = validateDatabaseName(
    readValue(request, body, "x-data-database", "database") ??
      (store === "cosmos"
        ? process.env.COSMOS_DATABASE
        : process.env.MONGO_DATABASE) ??
      DEFAULT_DATABASE,
  );
  const collection = validateCollectionName(
    readValue(request, body, "x-data-collection", "collection") ??
      defaultCollection,
  );

  return { store, database, collection };
}

export function dataContextHeaders(context: DataContext) {
  return {
    "X-Data-Store": context.store,
    "X-Data-Database": context.database,
    "X-Data-Collection": context.collection,
  };
}
