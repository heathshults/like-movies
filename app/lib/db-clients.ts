import { CosmosClient } from "@azure/cosmos";
import { MongoClient } from "mongodb";

const CONNECT_TIMEOUT_MS = Number(process.env.DB_CONNECT_TIMEOUT_MS) || 3_000;

export function parseCosmosConnectionString(connectionString: string) {
  const parts = Object.fromEntries(
    connectionString
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const separator = part.indexOf("=");
        return [part.slice(0, separator), part.slice(separator + 1)];
      }),
  );
  if (!parts.AccountEndpoint || !parts.AccountKey) {
    throw new Error(
      "Cosmos connection string must include AccountEndpoint and AccountKey.",
    );
  }
  return { endpoint: parts.AccountEndpoint, key: parts.AccountKey };
}

export function createMongoClient(connectionString: string) {
  return new MongoClient(connectionString, {
    serverSelectionTimeoutMS: CONNECT_TIMEOUT_MS,
    connectTimeoutMS: CONNECT_TIMEOUT_MS,
  });
}

export function createCosmosClient(connectionString: string) {
  return new CosmosClient({
    ...parseCosmosConnectionString(connectionString),
    connectionPolicy: {
      requestTimeout: CONNECT_TIMEOUT_MS * 2,
      // The emulator advertises "localhost"; use the configured endpoint as-is so it works from containers too.
      enableEndpointDiscovery: false,
    },
  });
}
