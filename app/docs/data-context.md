# `data-context.ts` Documentation

Resolves which database backend, database name, and collection a given API request should use. Every API route calls `getDataContext()` to build a `DataContext` before touching Mongo or Cosmos.

## Types

### `DataContext`

```javascript
interface DataContext {
  store: "cosmos" | "mongo";
  database: string;
  collection: CollectionName;
}
```

The resolved target for a data operation — which store, which database, which collection.

### `CollectionName`

```ts
"movieCatalog" | "userSessions" | "users" | "wifiAccessPoints";
```

The only collection names the app recognizes (`COLLECTION_NAMES`).

### `DataStore`

`"cosmos" | "mongo"` — the two supported backends.

## Functions

### `readValue(request, body, header, bodyField)`

Internal helper. Looks for an override value first in a request **header**, then falls back to a matching field in the parsed **JSON body**. Returns `undefined` if neither is set (or blank).

### `validateDatabaseName(database)`

Internal helper. Ensures the database name only contains `A-Z a-z 0-9 _ -` (max 63 chars). Throws `"Invalid database name."` otherwise. Prevents injection via arbitrary header/body input.

### `validateCollectionName(collection)`

Internal helper. Ensures the collection is one of the four allowed `COLLECTION_NAMES`. Throws `"Unsupported collection name."` otherwise.

### `getDataContext(request, body?, defaultCollection?)`

The main entry point. Builds a `DataContext` by resolving, in priority order:

| Field        | 1st: header         | 2nd: body field | 3rd: env var                                                             | 4th: fallback                                        |
| ------------ | ------------------- | --------------- | ------------------------------------------------------------------------ | ---------------------------------------------------- |
| `store`      | `x-data-store`      | `dataStore`     | `DATA_STORE`                                                             | `"mongo"`                                            |
| `database`   | `x-data-database`   | `database`      | `COSMOS_DATABASE` (if store=cosmos) or `MONGO_DATABASE` (if store=mongo) | `"EntertainmentSystemDB"`                            |
| `collection` | `x-data-collection` | `collection`    | —                                                                        | `defaultCollection` param (default `"movieCatalog"`) |

Throws if `store` isn't `"cosmos"`/`"mongo"`, or if database/collection validation fails.

### `dataContextHeaders(context)`

Converts a `DataContext` back into headers (`X-Data-Store`, `X-Data-Database`, `X-Data-Collection`). Used for forwarding the resolved context to downstream calls (e.g. server-to-server fetches) so the same target stays consistent across the call chain.

## How a developer chooses which database to use

**Per-request (highest priority)** — set either a header or a JSON body field on the fetch call:

```ts
fetch("/api/movies", {
  headers: {
    "x-data-store": "cosmos",
    "x-data-database": "MyOtherDB",
    "x-data-collection": "movieCatalog",
  },
});
```

or equivalently pass `dataStore`, `database`, `collection` fields in the request body (for routes that read a JSON body).

**Environment-level default** — if no header/body override is given, it falls back to:

- `DATA_STORE` env var to pick `cosmos` vs `mongo` (defaults to `mongo`)
- `COSMOS_DATABASE` / `MONGO_DATABASE` env var for the database name (defaults to `EntertainmentSystemDB`)

**Route-level default collection** — each route passes its own `defaultCollection` argument to `getDataContext`, so callers normally don't need to specify `collection` unless overriding it.
