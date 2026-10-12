import { describe, expect, it } from "vitest";

import {
  clampPercent,
  formatDuration,
  formatRelativeDay,
} from "../profileUtils";

describe("formatDuration", () => {
  it("shows minutes under an hour", () => {
    expect(formatDuration(0)).toBe("0 min");
    expect(formatDuration(59.6)).toBe("1 h");
    expect(formatDuration(45)).toBe("45 min");
  });

  it("shows hours, with leftover minutes only when there are some", () => {
    expect(formatDuration(120)).toBe("2 h");
    expect(formatDuration(125)).toBe("2 h 5 min");
  });

  it("treats negative and non-finite values as zero", () => {
    expect(formatDuration(-5)).toBe("0 min");
    expect(formatDuration(Number.NaN)).toBe("0 min");
  });
});

describe("formatRelativeDay", () => {
  const now = new Date("2026-10-12T15:00:00Z");

  it("names today and yesterday by calendar day, not by 24 hours", () => {
    expect(formatRelativeDay("2026-10-12T00:05:00Z", now)).toBe("Today");
    expect(formatRelativeDay("2026-10-11T23:55:00Z", now)).toBe("Yesterday");
  });

  it("counts days within the last week", () => {
    expect(formatRelativeDay("2026-10-10T10:00:00Z", now)).toBe("2 days ago");
    expect(formatRelativeDay("2026-10-06T10:00:00Z", now)).toBe("6 days ago");
  });

  it("uses a short date for older and for future timestamps", () => {
    expect(formatRelativeDay("2026-10-05T10:00:00Z", now)).toBe("Oct 5, 2026");
    expect(formatRelativeDay("2026-10-20T10:00:00Z", now)).toBe("Oct 20, 2026");
  });

  it("defaults to the current time and rejects invalid dates", () => {
    expect(formatRelativeDay(new Date().toISOString())).toBe("Today");
    expect(formatRelativeDay("nope", now)).toBe("");
  });
});

describe("clampPercent", () => {
  it("keeps values in 0-100 and zeroes non-finite ones", () => {
    expect(clampPercent(42)).toBe(42);
    expect(clampPercent(-3)).toBe(0);
    expect(clampPercent(140)).toBe(100);
    expect(clampPercent(Number.NaN)).toBe(0);
  });
});
