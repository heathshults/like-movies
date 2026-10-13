import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const container = {
  items: { query: vi.fn(), create: vi.fn(async () => ({})) },
};
const createCosmosClient = vi.hoisted(() => vi.fn());
vi.mock("../../db-clients", () => ({ createCosmosClient }));

async function load() {
  vi.resetModules();
  createCosmosClient.mockReset().mockReturnValue({
    database: () => ({ container: () => container }),
  });
  vi.stubEnv("COSMOS_CONNECTION_STRING", "AccountEndpoint=x;AccountKey=y");
  return import("../users");
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllEnvs());

describe("findUserByGithubId", () => {
  it("looks the account up by GitHub id only", async () => {
    const { findUserByGithubId } = await load();
    const record = { id: "user_1", githubId: "583231" };
    container.items.query.mockReturnValue({
      fetchAll: async () => ({ resources: [record] }),
    });

    expect(await findUserByGithubId("583231")).toBe(record);
    expect(container.items.query).toHaveBeenCalledWith({
      query: "SELECT * FROM c WHERE c.githubId = @githubId",
      parameters: [{ name: "@githubId", value: "583231" }],
    });
  });

  it("returns undefined when nobody is linked to it", async () => {
    const { findUserByGithubId } = await load();
    container.items.query.mockReturnValue({
      fetchAll: async () => ({ resources: [] }),
    });
    expect(await findUserByGithubId("1")).toBeUndefined();
  });
});

describe("createUser for GitHub accounts", () => {
  it("stores the GitHub id and no password hash", async () => {
    const { createUser } = await load();
    const user = await createUser({
      name: "The Octocat",
      email: "Octo@Example.com",
      githubId: "583231",
    });

    expect(user).toMatchObject({
      name: "The Octocat",
      email: "octo@example.com",
      githubId: "583231",
      role: "standard",
    });
    expect(user).not.toHaveProperty("passwordHash");
    expect(container.items.create).toHaveBeenCalledWith(user);
  });

  it("stores neither extra field when neither is given", async () => {
    const { createUser } = await load();
    const user = await createUser({ name: "A", email: "a@x.io" });
    expect(user).not.toHaveProperty("passwordHash");
    expect(user).not.toHaveProperty("githubId");
  });

  it("can hold both a password and a GitHub id", async () => {
    const { createUser } = await load();
    const user = await createUser({
      name: "A",
      email: "a@x.io",
      passwordHash: "h",
      githubId: "9",
    });
    expect(user).toMatchObject({ passwordHash: "h", githubId: "9" });
  });
});
