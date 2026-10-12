import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const container = {
  items: { query: vi.fn(), create: vi.fn(async () => ({})) },
};
const containerFor = vi.fn(() => container);
const databaseFor = vi.fn(() => ({ container: containerFor }));
const createCosmosClient = vi.hoisted(() => vi.fn());
vi.mock("../../db-clients", () => ({ createCosmosClient }));

async function load(
  env: { connection?: string; database?: string | null } = {},
) {
  vi.resetModules();
  createCosmosClient.mockReset().mockReturnValue({ database: databaseFor });
  vi.stubEnv(
    "COSMOS_CONNECTION_STRING",
    env.connection ?? "AccountEndpoint=x;AccountKey=y",
  );
  if (env.database === null) delete process.env.COSMOS_DATABASE;
  else vi.stubEnv("COSMOS_DATABASE", env.database ?? "Db");
  return import("../users");
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllEnvs());

describe("normalizeEmail", () => {
  it("trims and lower-cases", async () => {
    const { normalizeEmail } = await load();
    expect(normalizeEmail("  Ada@Example.COM ")).toBe("ada@example.com");
  });
});

describe("findUserByEmail", () => {
  it("queries case-insensitively and returns the first match", async () => {
    const { findUserByEmail } = await load();
    const record = { id: "user_1", email: "ada@example.com" };
    container.items.query.mockReturnValue({
      fetchAll: async () => ({ resources: [record] }),
    });

    expect(await findUserByEmail(" Ada@Example.com ")).toBe(record);
    expect(container.items.query).toHaveBeenCalledWith({
      query: "SELECT * FROM c WHERE LOWER(c.email) = @email",
      parameters: [{ name: "@email", value: "ada@example.com" }],
    });
    expect(databaseFor).toHaveBeenCalledWith("Db");
    expect(containerFor).toHaveBeenCalledWith("users");
  });

  it("returns undefined when nobody matches", async () => {
    const { findUserByEmail } = await load();
    container.items.query.mockReturnValue({
      fetchAll: async () => ({ resources: [] }),
    });
    expect(await findUserByEmail("nobody@example.com")).toBeUndefined();
  });

  it("reuses one Cosmos client and uses the default database name", async () => {
    const { findUserByEmail } = await load({ database: null });
    container.items.query.mockReturnValue({
      fetchAll: async () => ({ resources: [] }),
    });
    await findUserByEmail("a@x.io");
    await findUserByEmail("b@x.io");

    expect(createCosmosClient).toHaveBeenCalledTimes(1);
    expect(databaseFor).toHaveBeenCalledWith("EntertainmentSystemDB");
  });

  it("throws when Cosmos is not configured", async () => {
    const { findUserByEmail } = await load({ connection: "" });
    await expect(findUserByEmail("a@x.io")).rejects.toThrow(
      "COSMOS_CONNECTION_STRING must be set",
    );
  });
});

describe("createUser", () => {
  it("stores a normalized standard user with a generated id", async () => {
    const { createUser } = await load();
    const user = await createUser({
      name: "  Ada Lovelace ",
      email: " Ada@Example.com",
      passwordHash: "scrypt$hash",
    });

    expect(user).toMatchObject({
      name: "Ada Lovelace",
      email: "ada@example.com",
      role: "standard",
      passwordHash: "scrypt$hash",
      favoriteGenres: [],
    });
    expect(user.id).toMatch(/^user_[0-9a-f-]{36}$/);
    expect(Number.isNaN(Date.parse(user.createdAt))).toBe(false);
    expect(container.items.create).toHaveBeenCalledWith(user);
  });

  it("honours an explicit role", async () => {
    const { createUser } = await load();
    const user = await createUser({
      name: "A",
      email: "a@x.io",
      passwordHash: "h",
      role: "admin",
    });
    expect(user.role).toBe("admin");
  });
});

describe("toAuthUser", () => {
  it("exposes only the id, name and role, defaulting to standard", async () => {
    const { toAuthUser } = await load();
    const base = {
      id: "u1",
      name: "Ada",
      email: "a@x.io",
      favoriteGenres: [],
      createdAt: "x",
      passwordHash: "secret",
    };

    expect(toAuthUser({ ...base, role: "admin" })).toEqual({
      id: "u1",
      name: "Ada",
      role: "admin",
    });
    expect(toAuthUser(base)).toEqual({
      id: "u1",
      name: "Ada",
      role: "standard",
    });
  });
});
