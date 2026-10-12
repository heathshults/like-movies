import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DataContext } from "../data-context";

const movie = {
  id: "movie_1",
  genre: "Drama",
  title: "A",
  recommendations: [{ movieId: "movie_2", title: "B" }],
};
const session = {
  id: "user_1",
  deploymentId: "fleet",
  wifiStatus: "authenticated",
};

function cursor(rows: unknown[]) {
  const self = {
    sort: vi.fn(() => self),
    skip: vi.fn(() => self),
    limit: vi.fn(() => self),
    toArray: vi.fn(async () => rows),
  };
  return self;
}

const mongoCollection = {
  findOne: vi.fn(),
  find: vi.fn(),
  updateOne: vi.fn(async () => ({})),
  insertOne: vi.fn(async () => ({})),
  replaceOne: vi.fn(async () => ({})),
};
const mongoDb = {
  collection: vi.fn(() => mongoCollection),
  command: vi.fn(async () => ({ ok: 1 })),
};
const mongoClient = { db: vi.fn(() => mongoDb) };

const cosmosItem = {
  read: vi.fn(),
  patch: vi.fn(async () => ({})),
  replace: vi.fn(async () => ({})),
};
const cosmosContainer = {
  item: vi.fn(() => cosmosItem),
  items: {
    query: vi.fn(),
    create: vi.fn(async () => ({})),
  },
};
const cosmosDatabase = {
  container: vi.fn(() => cosmosContainer),
  read: vi.fn(async () => ({})),
};
const cosmosClient = { database: vi.fn(() => cosmosDatabase) };

vi.mock("../db-clients", () => ({
  createMongoClient: vi.fn(() => mongoClient),
  createCosmosClient: vi.fn(() => cosmosClient),
}));

async function loadHelper(env: { mongo?: string; cosmos?: string }) {
  vi.resetModules();
  vi.stubEnv("MONGO_CONNECTION_STRING", env.mongo ?? "");
  vi.stubEnv("COSMOS_CONNECTION_STRING", env.cosmos ?? "");
  const helper = await import("../dual-db-helper");
  const health = await import("../store-health");
  return { helper, health };
}

const ctx = (
  store: DataContext["store"],
  collection: DataContext["collection"],
): DataContext => ({ store, database: "Db", collection });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("dual-db-helper (mongo)", () => {
  it("reads movies, recommendations, sessions, users and access points", async () => {
    const { helper } = await loadHelper({ mongo: "mongodb://x" });
    mongoCollection.findOne.mockResolvedValueOnce(movie);
    expect(
      await helper.getMovieRecommendations(
        "movie_1",
        "Drama",
        ctx("mongo", "movieCatalog"),
      ),
    ).toEqual(movie.recommendations);
    mongoCollection.findOne.mockResolvedValueOnce(null);
    expect(
      await helper.getMovieRecommendations(
        "x",
        "Drama",
        ctx("mongo", "movieCatalog"),
      ),
    ).toEqual([]);

    mongoCollection.findOne.mockResolvedValueOnce(movie);
    expect(
      await helper.getMovieById(
        "movie_1",
        "Drama",
        ctx("mongo", "movieCatalog"),
      ),
    ).toBe(movie);
    mongoCollection.findOne.mockResolvedValueOnce(null);
    expect(
      await helper.getMovieById("x", "Drama", ctx("mongo", "movieCatalog")),
    ).toBeUndefined();

    mongoCollection.findOne.mockResolvedValueOnce(null);
    expect(
      await helper.getSession("u", "d", ctx("mongo", "userSessions")),
    ).toBeUndefined();
    mongoCollection.findOne.mockResolvedValueOnce(null);
    expect(
      await helper.getUserProfile("u", ctx("mongo", "users")),
    ).toBeUndefined();
    mongoCollection.findOne.mockResolvedValueOnce({ id: "u" });
    expect(await helper.getUserProfile("u", ctx("mongo", "users"))).toEqual({
      id: "u",
    });
    mongoCollection.findOne.mockResolvedValueOnce(null);
    expect(
      await helper.getWifiAccessPoint(
        "ap",
        "d",
        ctx("mongo", "wifiAccessPoints"),
      ),
    ).toBeUndefined();
    mongoCollection.findOne.mockResolvedValueOnce({ id: "ap" });
    expect(
      await helper.getWifiAccessPoint(
        "ap",
        "d",
        ctx("mongo", "wifiAccessPoints"),
      ),
    ).toEqual({ id: "ap" });
  });

  it("lists and pages movies with filters", async () => {
    const { helper } = await loadHelper({ mongo: "mongodb://x" });
    const listCursor = cursor([movie]);
    mongoCollection.find.mockReturnValueOnce(listCursor);
    expect(
      await helper.listMovies(
        { genre: "Drama", search: "a.b", limit: 5 },
        ctx("mongo", "movieCatalog"),
      ),
    ).toEqual([movie]);
    expect(mongoCollection.find).toHaveBeenCalledWith({
      genre: "Drama",
      title: { $regex: "a\\.b", $options: "i" },
    });
    expect(listCursor.limit).toHaveBeenCalledWith(5);

    const noLimitCursor = cursor([]);
    mongoCollection.find.mockReturnValueOnce(noLimitCursor);
    await helper.listMovies({}, ctx("mongo", "movieCatalog"));
    expect(noLimitCursor.limit).toHaveBeenCalledWith(helper.MAX_LIST_LIMIT);

    const hugeLimitCursor = cursor([]);
    mongoCollection.find.mockReturnValueOnce(hugeLimitCursor);
    await helper.listMovies({ limit: 1e9 }, ctx("mongo", "movieCatalog"));
    expect(hugeLimitCursor.limit).toHaveBeenCalledWith(helper.MAX_LIST_LIMIT);

    const zeroLimitCursor = cursor([]);
    mongoCollection.find.mockReturnValueOnce(zeroLimitCursor);
    await helper.listMovies({ limit: 0 }, ctx("mongo", "movieCatalog"));
    expect(zeroLimitCursor.limit).toHaveBeenCalledWith(1);

    mongoCollection.find.mockReturnValueOnce(cursor([movie, movie, movie]));
    expect(
      await helper.listMoviesByGenrePage(
        "Drama",
        2,
        2,
        ctx("mongo", "movieCatalog"),
      ),
    ).toEqual({ items: [movie, movie], hasMore: true });
    expect(mongoCollection.find).toHaveBeenLastCalledWith({ genre: "Drama" });

    mongoCollection.find.mockReturnValueOnce(cursor([movie]));
    await helper.listMoviesByGenrePage(
      "Drama",
      1,
      2,
      ctx("mongo", "movieCatalog"),
      true,
    );
    const [posterFilter] = mongoCollection.find.mock.lastCall as unknown as [
      { genre: string; posterUrl: { $not: RegExp } },
    ];
    expect(posterFilter.genre).toBe("Drama");
    expect(posterFilter.posterUrl.$not.test("/img/posters/poster-01.svg")).toBe(
      true,
    );
    expect(posterFilter.posterUrl.$not.test("/api/posters/a.jpg")).toBe(false);
  });

  it("creates, updates and patches documents", async () => {
    const { helper } = await loadHelper({ mongo: "mongodb://x" });
    const item = movie as never;
    expect(await helper.createMovie(item, ctx("mongo", "movieCatalog"))).toBe(
      item,
    );
    expect(await helper.updateMovie(item, ctx("mongo", "movieCatalog"))).toBe(
      item,
    );
    expect(mongoCollection.replaceOne).toHaveBeenCalled();

    mongoCollection.findOne.mockResolvedValue(session);
    expect(
      await helper.updatePlaybackTimestamp(
        "fleet",
        "user_1",
        "m",
        10,
        ctx("mongo", "userSessions"),
      ),
    ).toBe(session);
    expect(
      await helper.updateWifiStatus(
        "fleet",
        "user_1",
        "throttled",
        ctx("mongo", "userSessions"),
      ),
    ).toBe(session);
    expect(mongoCollection.updateOne).toHaveBeenCalledTimes(2);
  });

  it("rejects the wrong collection without falling back", async () => {
    const { helper } = await loadHelper({ mongo: "mongodb://x" });
    await expect(
      helper.getMovieById("m", "g", ctx("mongo", "users")),
    ).rejects.toThrow("requires collection 'movieCatalog'");
  });
});

describe("dual-db-helper (cosmos)", () => {
  it("reads and queries", async () => {
    const { helper } = await loadHelper({
      cosmos: "AccountEndpoint=x;AccountKey=y",
    });
    cosmosItem.read.mockResolvedValueOnce({ resource: movie });
    expect(
      await helper.getMovieRecommendations(
        "movie_1",
        "Drama",
        ctx("cosmos", "movieCatalog"),
      ),
    ).toEqual(movie.recommendations);
    cosmosItem.read.mockResolvedValueOnce({ resource: undefined });
    expect(
      await helper.getMovieRecommendations(
        "x",
        "Drama",
        ctx("cosmos", "movieCatalog"),
      ),
    ).toEqual([]);
    cosmosItem.read.mockResolvedValueOnce({ resource: movie });
    expect(
      await helper.getMovieById(
        "movie_1",
        "Drama",
        ctx("cosmos", "movieCatalog"),
      ),
    ).toBe(movie);
    cosmosItem.read.mockResolvedValueOnce({ resource: { id: "u" } });
    expect(await helper.getUserProfile("u", ctx("cosmos", "users"))).toEqual({
      id: "u",
    });
    cosmosItem.read.mockResolvedValueOnce({ resource: { id: "ap" } });
    expect(
      await helper.getWifiAccessPoint(
        "ap",
        "d",
        ctx("cosmos", "wifiAccessPoints"),
      ),
    ).toEqual({ id: "ap" });

    const fetchAll = vi.fn(async () => ({ resources: [movie] }));
    cosmosContainer.items.query.mockReturnValue({ fetchAll });
    await helper.listMovies(
      { genre: "Drama", search: "AB", limit: 3 },
      ctx("cosmos", "movieCatalog"),
    );
    expect(cosmosContainer.items.query).toHaveBeenLastCalledWith({
      query:
        "SELECT * FROM c WHERE c.genre = @genre AND CONTAINS(LOWER(c.title), @search) ORDER BY c.releaseDate DESC OFFSET 0 LIMIT @limit",
      parameters: [
        { name: "@genre", value: "Drama" },
        { name: "@search", value: "ab" },
        { name: "@limit", value: 3 },
      ],
    });
    await helper.listMovies({}, ctx("cosmos", "movieCatalog"));
    expect(cosmosContainer.items.query).toHaveBeenLastCalledWith({
      query:
        "SELECT * FROM c  ORDER BY c.releaseDate DESC OFFSET 0 LIMIT @limit",
      parameters: [{ name: "@limit", value: helper.MAX_LIST_LIMIT }],
    });
    expect(
      await helper.listMoviesByGenrePage(
        "Drama",
        1,
        5,
        ctx("cosmos", "movieCatalog"),
      ),
    ).toEqual({ items: [movie], hasMore: false });
    expect(cosmosContainer.items.query).toHaveBeenLastCalledWith({
      query:
        "SELECT * FROM c WHERE c.genre = @genre ORDER BY c.releaseDate DESC OFFSET @offset LIMIT @limit",
      parameters: [
        { name: "@genre", value: "Drama" },
        { name: "@offset", value: 0 },
        { name: "@limit", value: 6 },
      ],
    });

    await helper.listMoviesByGenrePage(
      "Drama",
      2,
      5,
      ctx("cosmos", "movieCatalog"),
      true,
    );
    expect(cosmosContainer.items.query).toHaveBeenLastCalledWith({
      query:
        "SELECT * FROM c WHERE c.genre = @genre AND NOT STARTSWITH(c.posterUrl, @posterPrefix) ORDER BY c.releaseDate DESC OFFSET @offset LIMIT @limit",
      parameters: [
        { name: "@genre", value: "Drama" },
        { name: "@posterPrefix", value: "/img/posters/" },
        { name: "@offset", value: 5 },
        { name: "@limit", value: 6 },
      ],
    });
  });

  it("creates and replaces movies", async () => {
    const { helper } = await loadHelper({
      cosmos: "AccountEndpoint=x;AccountKey=y",
    });
    const item = movie as never;
    await helper.createMovie(item, ctx("cosmos", "movieCatalog"));
    await helper.updateMovie(item, ctx("cosmos", "movieCatalog"));
    expect(cosmosContainer.items.create).toHaveBeenCalledWith(item);
    expect(cosmosItem.replace).toHaveBeenCalledWith(item);
  });

  it.each([
    [
      "updatePlaybackTimestamp",
      (h: typeof import("../dual-db-helper"), c: DataContext) =>
        h.updatePlaybackTimestamp("fleet", "user_1", "m", 5, c),
    ],
    [
      "updateWifiStatus",
      (h: typeof import("../dual-db-helper"), c: DataContext) =>
        h.updateWifiStatus("fleet", "user_1", "throttled", c),
    ],
  ])(
    "%s creates a missing session, then patches existing ones",
    async (_name, run) => {
      const { helper } = await loadHelper({
        cosmos: "AccountEndpoint=x;AccountKey=y",
      });
      const context = ctx("cosmos", "userSessions");

      cosmosItem.read
        .mockResolvedValueOnce({ resource: undefined })
        .mockResolvedValueOnce({ resource: session });
      expect(await run(helper, context)).toBe(session);
      expect(cosmosContainer.items.create).toHaveBeenCalledOnce();

      cosmosItem.read
        .mockResolvedValueOnce({ resource: session })
        .mockResolvedValueOnce({ resource: session });
      expect(await run(helper, context)).toBe(session);
      expect(cosmosItem.patch).toHaveBeenCalledOnce();
    },
  );
});

describe("fallback and health", () => {
  it("serves from the other store when the requested one is unreachable", async () => {
    const { helper } = await loadHelper({
      mongo: "mongodb://x",
      cosmos: "AccountEndpoint=x;AccountKey=y",
    });
    cosmosItem.read.mockRejectedValueOnce(
      Object.assign(new Error("down"), { code: "ECONNREFUSED" }),
    );
    mongoCollection.findOne.mockResolvedValueOnce(movie);
    expect(
      await helper.getMovieById(
        "movie_1",
        "Drama",
        ctx("cosmos", "movieCatalog"),
      ),
    ).toBe(movie);
  });

  it("falls back when a store is not configured", async () => {
    const { helper } = await loadHelper({ mongo: "mongodb://x" });
    mongoCollection.findOne.mockResolvedValueOnce({ id: "u" });
    expect(await helper.getUserProfile("u", ctx("cosmos", "users"))).toEqual({
      id: "u",
    });
  });

  it("throws when no store is configured", async () => {
    const { helper, health } = await loadHelper({});
    await expect(
      helper.getUserProfile("u", ctx("mongo", "users")),
    ).rejects.toBeInstanceOf(health.StoreNotConfiguredError);
  });

  it("pings each store", async () => {
    const configured = await loadHelper({
      mongo: "mongodb://x",
      cosmos: "AccountEndpoint=x;AccountKey=y",
    });
    await configured.helper.pingStore("mongo", "Db");
    await configured.helper.pingStore("cosmos", "Db");
    expect(mongoDb.command).toHaveBeenCalledWith({ ping: 1 });
    expect(cosmosDatabase.read).toHaveBeenCalled();

    const empty = await loadHelper({});
    await expect(empty.helper.pingStore("mongo", "Db")).rejects.toThrow(
      "Mongo not configured",
    );
    await expect(empty.helper.pingStore("cosmos", "Db")).rejects.toThrow(
      "Cosmos not configured",
    );
  });
});
