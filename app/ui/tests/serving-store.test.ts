import { describe, expect, it } from "vitest";
import { resolveServingStore } from "../DatabaseSelectionContext";
import { describeServingStore } from "../components/Navigation/Navigation";

describe("resolveServingStore", () => {
  it("assumes the selection until health is known", () => {
    expect(resolveServingStore("cosmos", undefined)).toBe("cosmos");
  });
  it("keeps the selected store when it is up", () => {
    expect(resolveServingStore("mongo", { mongo: true, cosmos: false })).toBe(
      "mongo",
    );
  });
  it("falls back to the other store", () => {
    expect(resolveServingStore("mongo", { mongo: false, cosmos: true })).toBe(
      "cosmos",
    );
    expect(resolveServingStore("cosmos", { mongo: true, cosmos: false })).toBe(
      "mongo",
    );
  });
  it("returns undefined when both are down", () => {
    expect(
      resolveServingStore("mongo", { mongo: false, cosmos: false }),
    ).toBeUndefined();
  });
});

describe("describeServingStore", () => {
  it("labels normal, fallback and outage states", () => {
    expect(describeServingStore("mongo", "mongo")).toEqual({
      text: "Serving: MongoDB",
      color: "#4caf50",
    });
    expect(describeServingStore("cosmos", "mongo")).toEqual({
      text: "Serving: CosmosDB (fallback)",
      color: "#ff9800",
    });
    expect(describeServingStore(undefined, "mongo")).toEqual({
      text: "No database available",
      color: "#f44336",
    });
  });
});
