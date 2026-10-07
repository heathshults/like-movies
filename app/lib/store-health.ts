import type { DataContext, DataStore } from "./data-context";

const DOWN_COOLDOWN_MS =
  Number(process.env.DATA_STORE_DOWN_COOLDOWN_MS) || 15_000;
const NETWORK_ERROR_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "EAI_AGAIN",
]);
const UNAVAILABLE_ERROR_NAMES = new Set([
  "MongoServerSelectionError",
  "MongoNetworkError",
  "MongoNetworkTimeoutError",
  "MongoTopologyClosedError",
  "MongoNotConnectedError",
  "TimeoutError",
  "StoreNotConfiguredError",
]);

const downUntil = new Map<DataStore, number>();

export class StoreNotConfiguredError extends Error {
  override name = "StoreNotConfiguredError";
}

export type StoreLogger = Pick<Console, "warn" | "info">;

export function otherStore(store: DataStore): DataStore {
  return store === "mongo" ? "cosmos" : "mongo";
}

/** True for connectivity/configuration failures; false for query or validation errors. */
export function isStoreUnavailableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { name, code, statusCode, cause } = error as {
    name?: unknown;
    code?: unknown;
    statusCode?: unknown;
    cause?: unknown;
  };
  if (typeof name === "string" && UNAVAILABLE_ERROR_NAMES.has(name))
    return true;
  if (typeof code === "string" && NETWORK_ERROR_CODES.has(code)) return true;
  if (statusCode === 408 || statusCode === 503) return true;
  return cause ? isStoreUnavailableError(cause) : false;
}

export function markStoreDown(store: DataStore, now = Date.now()) {
  downUntil.set(store, now + DOWN_COOLDOWN_MS);
}

export function markStoreUp(store: DataStore) {
  downUntil.delete(store);
}

export function isStoreMarkedDown(store: DataStore, now = Date.now()) {
  return (downUntil.get(store) ?? 0) > now;
}

/**
 * Runs the operation against the requested store and transparently retries
 * on the other store when the first one is unreachable.
 */
export async function withStoreFallback<T>(
  context: DataContext,
  operation: (context: DataContext) => Promise<T>,
  logger: StoreLogger = console,
): Promise<T> {
  const preferred = context.store;
  const fallback = otherStore(preferred);
  // Skip the known-down store first so requests don't pay its timeout on every call.
  const order =
    isStoreMarkedDown(preferred) && !isStoreMarkedDown(fallback)
      ? [fallback, preferred]
      : [preferred, fallback];

  let lastError: unknown;
  for (const store of order) {
    try {
      const result = await operation({ ...context, store });
      markStoreUp(store);
      if (store !== preferred) {
        logger.info(
          `[data-store] served ${context.collection} from fallback "${store}" (requested "${preferred}")`,
        );
      }
      return result;
    } catch (error) {
      if (!isStoreUnavailableError(error)) throw error;
      markStoreDown(store);
      logger.warn(
        `[data-store] "${store}" unavailable for ${context.collection}: ${(error as Error).message}`,
      );
      lastError = error;
    }
  }
  throw lastError;
}

export function resetStoreHealth() {
  downUntil.clear();
}
