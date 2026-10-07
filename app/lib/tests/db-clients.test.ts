import { CosmosClient } from "@azure/cosmos";
import { MongoClient } from "mongodb";
import { describe, expect, it } from "vitest";
import {
  createCosmosClient,
  createMongoClient,
  parseCosmosConnectionString,
} from "../db-clients";

const KEY = "dGVzdC1rZXk=";

describe("parseCosmosConnectionString", () => {
  it("extracts endpoint and key, keeping '=' padding in the key", () => {
    expect(
      parseCosmosConnectionString(
        `AccountEndpoint=http://localhost:9900/; AccountKey=${KEY};`,
      ),
    ).toEqual({ endpoint: "http://localhost:9900/", key: KEY });
  });

  it("rejects incomplete strings", () => {
    expect(() =>
      parseCosmosConnectionString("AccountEndpoint=http://localhost:9900/"),
    ).toThrow("AccountEndpoint and AccountKey");
  });
});

describe("client factories", () => {
  it("creates a Mongo client with short timeouts", async () => {
    const client = createMongoClient("mongodb://127.0.0.1:1");
    expect(client).toBeInstanceOf(MongoClient);
    expect(client.options.serverSelectionTimeoutMS).toBe(3_000);
    await client.close();
  });

  it("creates a Cosmos client without endpoint discovery", () => {
    const client = createCosmosClient(
      `AccountEndpoint=http://localhost:9900/;AccountKey=${KEY}`,
    );
    expect(client).toBeInstanceOf(CosmosClient);
    client.dispose();
  });
});
