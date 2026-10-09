import { describe, expect, it, vi } from "vitest";
import type { MovieCatalogItem } from "../../api/data/schema";
import {
  planMovieSeed,
  seedMovies,
  type SeedMarker,
  type SeedTarget,
  type SourceFingerprint,
} from "../seed-runner";

const fingerprint: SourceFingerprint = {
  sourceFile: "movies.csv",
  sourceBytes: 100,
  videoUrl: "https://media/v.mov",
};
const fixedNow = () => new Date("2026-10-07T00:00:00.000Z");

function marker(overrides: Partial<SeedMarker> = {}): SeedMarker {
  return {
    id: "movieCatalog",
    ...fingerprint,
    rowsDone: 10,
    movieCount: 8,
    status: "complete",
    updatedAt: "x",
    ...overrides,
  };
}

function fakeTarget(name: string, failOn?: "marker" | "movies" | "final") {
  const markers: SeedMarker[] = [];
  const written: string[] = [];
  const target: SeedTarget = {
    name,
    readMarker: vi.fn(async () => undefined),
    writeMarker: vi.fn(async (value: SeedMarker) => {
      if (failOn === "marker") throw new Error("marker down");
      if (failOn === "final" && value.status === "complete") {
        throw "final down";
      }
      markers.push(value);
    }),
    writeMovies: vi.fn(async (movies: MovieCatalogItem[]) => {
      if (failOn === "movies") throw new Error("movies down");
      written.push(...movies.map((movie) => movie.id));
    }),
    syncMediaUrls: vi.fn(async () => 0),
  };
  return { target, markers, written };
}

async function* rows(count: number) {
  for (let index = 0; index < count; index += 1) {
    yield { id: String(index), skip: index % 5 === 4 ? "yes" : "" };
  }
}

const toMovie = (row: Record<string, string>) =>
  row.skip ? undefined : ({ id: `movie_${row.id}` } as MovieCatalogItem);
const logger = () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() });

describe("planMovieSeed", () => {
  it("seeds from scratch without a marker, on source change, or when forced", () => {
    const fresh = { action: "seed", resumeFrom: 0, previousCount: 0 };
    expect(planMovieSeed(undefined, fingerprint, false)).toEqual(fresh);
    expect(
      planMovieSeed(marker({ sourceBytes: 1 }), fingerprint, false),
    ).toEqual(fresh);
    expect(
      planMovieSeed(marker({ sourceFile: "other.csv" }), fingerprint, false),
    ).toEqual(fresh);
    expect(planMovieSeed(marker(), fingerprint, true)).toEqual(fresh);
  });

  it("resumes an in-progress seed", () => {
    expect(
      planMovieSeed(marker({ status: "in-progress" }), fingerprint, false),
    ).toEqual({ action: "seed", resumeFrom: 10, previousCount: 8 });
  });

  it("syncs URLs when only the video URL changed", () => {
    expect(
      planMovieSeed(marker({ videoUrl: "old" }), fingerprint, false),
    ).toEqual({ action: "sync-urls" });
  });

  it("skips a completed seed", () => {
    expect(planMovieSeed(marker(), fingerprint, false)).toEqual({
      action: "skip",
    });
  });
});

describe("seedMovies", () => {
  it("writes every importable row to all targets and records completion", async () => {
    const mongo = fakeTarget("mongo");
    const cosmos = fakeTarget("cosmos");
    const log = logger();
    const result = await seedMovies(
      rows(12),
      [
        { target: mongo.target, resumeFrom: 0, previousCount: 0 },
        { target: cosmos.target, resumeFrom: 0, previousCount: 0 },
      ],
      {
        fingerprint,
        toMovie,
        logger: log,
        batchSize: 3,
        checkpointEvery: 2,
        progressEvery: 5,
        now: fixedNow,
      },
    );

    expect(result).toEqual({
      rowsRead: 12,
      skippedRows: 2,
      succeeded: { mongo: 10, cosmos: 10 },
      failed: [],
    });
    expect(mongo.written).toHaveLength(10);
    expect(mongo.markers[0]).toMatchObject({
      status: "in-progress",
      rowsDone: 0,
    });
    expect(
      mongo.markers.some((m) => m.status === "in-progress" && m.rowsDone > 0),
    ).toBe(true);
    expect(mongo.markers.at(-1)).toEqual({
      id: "movieCatalog",
      ...fingerprint,
      rowsDone: 12,
      movieCount: 10,
      status: "complete",
      updatedAt: "2026-10-07T00:00:00.000Z",
    });
    expect(log.info).toHaveBeenCalledWith(
      expect.stringContaining("CSV rows processed"),
    );
  });

  it("resumes each target from its own row offset", async () => {
    const cosmos = fakeTarget("cosmos");
    const result = await seedMovies(
      rows(10),
      [{ target: cosmos.target, resumeFrom: 6, previousCount: 5 }],
      { fingerprint, toMovie, logger: logger(), batchSize: 2 },
    );
    expect(cosmos.written).toEqual(["movie_6", "movie_7", "movie_8"]);
    expect(result.succeeded).toEqual({ cosmos: 8 });
  });

  it("drops a failing target while others continue", async () => {
    const mongo = fakeTarget("mongo");
    const cosmos = fakeTarget("cosmos", "movies");
    const log = logger();
    const result = await seedMovies(
      rows(6),
      [
        { target: mongo.target, resumeFrom: 0, previousCount: 0 },
        { target: cosmos.target, resumeFrom: 0, previousCount: 0 },
      ],
      { fingerprint, toMovie, logger: log, batchSize: 2 },
    );
    expect(result.failed).toEqual(["cosmos"]);
    expect(result.succeeded).toEqual({ mongo: 5 });
    expect(cosmos.target.writeMovies).toHaveBeenCalledTimes(1);
    expect(log.error).toHaveBeenCalledWith(
      expect.stringContaining("cosmos: movie seed stopped (movies down)"),
    );
  });

  it("stops reading once every target has failed", async () => {
    const broken = fakeTarget("mongo", "marker");
    const result = await seedMovies(
      rows(50),
      [{ target: broken.target, resumeFrom: 0, previousCount: 0 }],
      { fingerprint, toMovie, logger: logger() },
    );
    expect(result.failed).toEqual(["mongo"]);
    expect(result.rowsRead).toBe(1);
    expect(broken.target.writeMovies).not.toHaveBeenCalled();
  });

  it("reports a target whose final marker write fails", async () => {
    const target = fakeTarget("cosmos", "final");
    const log = logger();
    const result = await seedMovies(
      rows(3),
      [{ target: target.target, resumeFrom: 0, previousCount: 0 }],
      { fingerprint, toMovie, logger: log },
    );
    expect(result.failed).toEqual(["cosmos"]);
    expect(result.succeeded).toEqual({});
    expect(log.error).toHaveBeenCalledWith(
      expect.stringContaining('"final down"'),
    );
  });

  it("uses default options", async () => {
    const mongo = fakeTarget("mongo");
    const result = await seedMovies(
      rows(2),
      [{ target: mongo.target, resumeFrom: 0, previousCount: 0 }],
      { fingerprint, toMovie, logger: logger() },
    );
    expect(result.succeeded).toEqual({ mongo: 2 });
    expect(mongo.markers.at(-1)?.updatedAt).toMatch(/^\d{4}-/);
  });
});
