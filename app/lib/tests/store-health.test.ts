import { afterEach, describe, expect, it, vi } from "vitest";
import type { DataContext } from "../data-context";
import {
  StoreNotConfiguredError,
  isStoreMarkedDown,
  isStoreUnavailableError,
  markStoreDown,
  markStoreUp,
  otherStore,
  resetStoreHealth,
  withStoreFallback,
} from "../store-health";

const context: DataContext = {
  store: "mongo",
  database: "EntertainmentSystemDB",
  collection: "movieCatalog",
};
const logger = () => ({ warn: vi.fn(), info: vi.fn() });
const unavailable = () =>
  Object.assign(new Error("refused"), { code: "ECONNREFUSED" });

afterEach(() => resetStoreHealth());

describe("otherStore", () => {
  it("swaps stores", () => {
    expect(otherStore("mongo")).toBe("cosmos");
    expect(otherStore("cosmos")).toBe("mongo");
  });
});

describe("isStoreUnavailableError", () => {
  it.each([
    [{ name: "MongoServerSelectionError" }],
    [new StoreNotConfiguredError("missing")],
    [{ code: "ETIMEDOUT" }],
    [{ statusCode: 503 }],
    [{ statusCode: 408 }],
    [{ cause: { code: "ECONNRESET" } }],
  ])("detects %o", (error) => {
    expect(isStoreUnavailableError(error)).toBe(true);
  });

  it.each([
    [undefined],
    ["text"],
    [new Error("bad query")],
    [{ statusCode: 404 }],
  ])("ignores %o", (error) => {
    expect(isStoreUnavailableError(error)).toBe(false);
  });
});

describe("store down tracking", () => {
  it("expires after the cooldown", () => {
    markStoreDown("cosmos", 1_000);
    expect(isStoreMarkedDown("cosmos", 1_001)).toBe(true);
    expect(isStoreMarkedDown("cosmos", 1_000 + 15_001)).toBe(false);
    markStoreDown("cosmos");
    markStoreUp("cosmos");
    expect(isStoreMarkedDown("cosmos")).toBe(false);
  });
});

describe("withStoreFallback", () => {
  it("uses the requested store when healthy", async () => {
    const log = logger();
    const operation = vi.fn(async (ctx: DataContext) => ctx.store);
    await expect(withStoreFallback(context, operation, log)).resolves.toBe(
      "mongo",
    );
    expect(operation).toHaveBeenCalledTimes(1);
    expect(log.info).not.toHaveBeenCalled();
  });

  it("falls back when the requested store is unreachable", async () => {
    const log = logger();
    const operation = vi.fn(async (ctx: DataContext) => {
      if (ctx.store === "mongo") throw unavailable();
      return ctx.store;
    });
    await expect(withStoreFallback(context, operation, log)).resolves.toBe(
      "cosmos",
    );
    expect(isStoreMarkedDown("mongo")).toBe(true);
    expect(log.warn).toHaveBeenCalledOnce();
    expect(log.info).toHaveBeenCalledOnce();
  });

  it("skips a store already marked down", async () => {
    markStoreDown("mongo");
    const operation = vi.fn(async (ctx: DataContext) => ctx.store);
    await expect(withStoreFallback(context, operation, logger())).resolves.toBe(
      "cosmos",
    );
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("rethrows non-connectivity errors without falling back", async () => {
    const operation = vi.fn(async () => {
      throw new Error("bad query");
    });
    await expect(
      withStoreFallback(context, operation, logger()),
    ).rejects.toThrow("bad query");
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("throws the last error when both stores are down", async () => {
    const operation = vi.fn(async () => {
      throw unavailable();
    });
    await expect(
      withStoreFallback(context, operation, logger()),
    ).rejects.toThrow("refused");
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it("defaults to console logging", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await withStoreFallback(context, async (ctx) => {
      if (ctx.store === "mongo") throw unavailable();
    });
    expect(warn).toHaveBeenCalled();
    expect(info).toHaveBeenCalled();
    info.mockRestore();
    warn.mockRestore();
  });
});
