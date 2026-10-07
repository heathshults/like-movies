import { describe, expect, it } from "vitest";
import {
  buildMovie,
  buildPosterUrl,
  isExplicit,
  parseMovieRow,
  resolveGenre,
  stableBucket,
} from "../movie-seed-mapper";

const media = { videoUrl: "https://localhost:8092/sample-video.mov" };

describe("stableBucket", () => {
  it("is deterministic and within range", () => {
    expect(stableBucket("12345", 10)).toBe(stableBucket("12345", 10));
    for (const id of ["1", "abc", "999999", ""]) {
      const bucket = stableBucket(id, 7);
      expect(bucket).toBeGreaterThanOrEqual(0);
      expect(bucket).toBeLessThan(7);
    }
  });
});

describe("isExplicit", () => {
  it("flags adult certifications", () => {
    expect(isExplicit("Fine", "", "NC-17")).toBe(true);
  });
  it("flags explicit titles and keywords", () => {
    expect(isExplicit("Erotic Tales", "", undefined)).toBe(true);
    expect(isExplicit("Fine", "drama, hentai", "PG")).toBe(true);
  });
  it("allows normal content", () => {
    expect(isExplicit("Ariel", "finland", "PG-13")).toBe(false);
  });
});

describe("parseMovieRow", () => {
  it("maps a complete row with case/space-insensitive headers", () => {
    expect(
      parseMovieRow({
        " ID ": "2",
        Title: "Ariel",
        popularity: "3.5",
        poster_path: "/abc.jpg",
        release_date: "1988-10-21",
        genres: "Drama, Comedy",
        overview: "A Finnish man...",
        runtime: "73",
      }),
    ).toEqual({
      id: "2",
      title: "Ariel",
      popularity: 3.5,
      posterPath: "/abc.jpg",
      releaseDate: "1988-10-21",
      genre: "Drama, Comedy",
      overview: "A Finnish man...",
      runtime: 73,
    });
  });

  it("keeps rows with missing fields using placeholders", () => {
    expect(parseMovieRow({ id: "7", title: " ", popularity: "x" })).toEqual({
      id: "7",
      title: "Untitled (TMDB 7)",
      popularity: 0,
      posterPath: undefined,
      releaseDate: "",
      genre: undefined,
      overview: undefined,
      runtime: undefined,
    });
  });

  it("falls back to original_title", () => {
    expect(parseMovieRow({ id: "8", original_title: "Orig" })?.title).toBe(
      "Orig",
    );
  });

  it("rejects rows without an id", () => {
    expect(parseMovieRow({ title: "No id" })).toBeUndefined();
  });

  it("rejects explicit rows", () => {
    expect(
      parseMovieRow({ id: "9", title: "Ok", certification_us: "x" }),
    ).toBeUndefined();
    expect(
      parseMovieRow({ id: "10", title: "Ok", keywords: "softcore" }),
    ).toBeUndefined();
  });
});

describe("resolveGenre", () => {
  it("uses the first supported source genre", () => {
    expect(resolveGenre("Western|Comedy,Drama", "1")).toBe("Comedy");
  });
  it("falls back deterministically by id", () => {
    expect(resolveGenre("Western", "42")).toBe(resolveGenre(undefined, "42"));
  });
});

describe("buildPosterUrl", () => {
  it("encodes TMDB poster paths through the poster proxy", () => {
    expect(buildPosterUrl("1", "/a b/c.jpg")).toBe("/api/posters/a%20b/c.jpg");
  });
  it("uses a stable local placeholder when missing", () => {
    expect(buildPosterUrl("1", undefined)).toMatch(
      /^\/img\/posters\/poster-(0[1-9]|10)\.svg$/,
    );
    expect(buildPosterUrl("1", undefined)).toBe(buildPosterUrl("1", undefined));
  });
});

describe("buildMovie", () => {
  it("builds a catalog item with media URLs", () => {
    const movie = buildMovie(
      {
        id: "2",
        title: "Ariel",
        popularity: 1,
        posterPath: "/p.jpg",
        releaseDate: "1988-10-21",
        genre: "Drama",
        overview: "Story",
        runtime: 73,
      },
      media,
    );
    expect(movie).toEqual({
      id: "movie_2",
      title: "Ariel",
      genre: "Drama",
      durationMinutes: 73,
      releaseDate: "1988-10-21",
      videoUrl: media.videoUrl,
      posterUrl: "/api/posters/p.jpg",
      description: "Story",
      tags: ["drama"],
      recommendations: [],
      _ts: 0,
    });
  });

  it("fills duration and description placeholders", () => {
    const movie = buildMovie(
      { id: "5", title: "X", popularity: 0, releaseDate: "" },
      media,
    );
    expect(movie.durationMinutes).toBeGreaterThanOrEqual(80);
    expect(movie.durationMinutes).toBeLessThan(140);
    expect(movie.description).toBe(`A ${movie.genre.toLowerCase()} story: X.`);
  });
});
