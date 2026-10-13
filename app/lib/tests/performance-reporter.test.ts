import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  PERFORMANCE_REPORT_EVENT,
  type PerformanceReport,
} from "../performance-reporter";

let reports: PerformanceReport[];

beforeAll(() => {
  const target = new EventTarget();
  Object.assign(target, { location: { pathname: "/movies" } });
  // The reporter reads `window` at call time, so a stub is enough in the node env.
  (globalThis as { window?: unknown }).window = target;
  target.addEventListener(PERFORMANCE_REPORT_EVENT, (event) =>
    reports.push((event as CustomEvent<PerformanceReport>).detail),
  );
});

beforeEach(() => {
  reports = [];
});

describe("reportPerformance", () => {
  it("dispatches name, duration and pathname", () => {
    globalThis.reportPerformance("fn", 12);

    expect(reports).toEqual([{ name: "fn", duration: 12, pathname: "/movies" }]);
  });

  it("includes params when given", () => {
    globalThis.reportPerformance(" fetchMoviesByGenre ", 5, {
      genre: "Action",
      page: 1,
    });

    expect(reports).toEqual([
      {
        name: "fetchMoviesByGenre",
        duration: 5,
        params: { genre: "Action", page: 1 },
        pathname: "/movies",
      },
    ]);
  });

  it("ignores blank names and invalid durations", () => {
    globalThis.reportPerformance("  ", 1);
    globalThis.reportPerformance("fn", -1);
    globalThis.reportPerformance("fn", Number.NaN);

    expect(reports).toEqual([]);
  });

  it("does nothing without a window", () => {
    const saved = (globalThis as { window?: unknown }).window;
    delete (globalThis as { window?: unknown }).window;
    try {
      globalThis.reportPerformance("fn", 1);
    } finally {
      (globalThis as { window?: unknown }).window = saved;
    }

    expect(reports).toEqual([]);
  });
});

describe("module re-evaluation", () => {
  it("keeps the first registered reporter", async () => {
    const original = globalThis.reportPerformance;
    vi.resetModules();
    await import("../performance-reporter");

    expect(globalThis.reportPerformance).toBe(original);
  });
});
