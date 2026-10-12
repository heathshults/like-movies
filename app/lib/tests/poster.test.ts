import { describe, expect, it } from "vitest";

import { isPlaceholderPoster } from "../poster";

describe("isPlaceholderPoster", () => {
  it("flags the seeded local placeholder SVGs", () => {
    expect(isPlaceholderPoster("/img/posters/poster-01.svg")).toBe(true);
  });

  it("accepts real, empty and missing poster URLs", () => {
    expect(isPlaceholderPoster("/api/posters/a.jpg")).toBe(false);
    expect(isPlaceholderPoster("")).toBe(false);
    expect(isPlaceholderPoster(undefined)).toBe(false);
  });
});
