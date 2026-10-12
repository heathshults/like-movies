import { describe, expect, it } from "vitest";
import type { MovieCatalogItem } from "../../../api/data/schema";
import {
  EMPTY_DRAFT,
  initialMoviesState,
  moviesReducer,
  toDraft,
  type MoviesState,
} from "../moviesReducer";

const movie = (id: string, title = `Movie ${id}`): MovieCatalogItem => ({
  id,
  title,
  genre: "Drama",
  durationMinutes: 120,
  releaseDate: "2020-01-02",
  videoUrl: "https://localhost:8092/sample-video.mov",
  posterUrl: "/img/posters/poster-01.svg",
  description: "A film.",
  tags: ["a", "b"],
  recommendations: [],
  _ts: 1,
});

describe("toDraft", () => {
  it("maps a movie to string-valued form fields", () => {
    expect(toDraft(movie("m1"))).toEqual({
      title: "Movie m1",
      genre: "Drama",
      releaseDate: "2020-01-02",
      durationMinutes: "120",
      description: "A film.",
      tags: "a, b",
      videoUrl: "https://localhost:8092/sample-video.mov",
      posterUrl: "/img/posters/poster-01.svg",
    });
  });
});

describe("moviesReducer", () => {
  const base: MoviesState = {
    ...initialMoviesState,
    loading: false,
    error: "old",
  };

  it("starts with the grid loading and the drawer closed", () => {
    expect(initialMoviesState).toMatchObject({
      movies: [],
      loading: true,
      saving: false,
      drawerOpen: false,
      editingMovie: null,
      error: null,
    });
  });

  it("LOAD_START sets loading and clears the error", () => {
    expect(moviesReducer(base, { type: "LOAD_START" })).toMatchObject({
      loading: true,
      error: null,
    });
  });

  it("LOAD_SUCCESS stores movies and stops loading", () => {
    const movies = [movie("m1")];
    expect(
      moviesReducer(
        { ...base, loading: true },
        { type: "LOAD_SUCCESS", movies },
      ),
    ).toMatchObject({ movies, loading: false });
  });

  it("LOAD_FAILURE stores the message and stops loading", () => {
    expect(
      moviesReducer(
        { ...base, loading: true },
        { type: "LOAD_FAILURE", message: "nope" },
      ),
    ).toMatchObject({ error: "nope", loading: false });
  });

  it("OPEN_CREATE resets the form and opens the drawer", () => {
    const state = moviesReducer(
      { ...base, editingMovie: movie("m1"), draft: toDraft(movie("m1")) },
      { type: "OPEN_CREATE" },
    );
    expect(state).toMatchObject({
      editingMovie: null,
      draft: EMPTY_DRAFT,
      error: null,
      drawerOpen: true,
    });
  });

  it("OPEN_EDIT loads the movie into the form and opens the drawer", () => {
    const target = movie("m2");
    expect(
      moviesReducer(base, { type: "OPEN_EDIT", movie: target }),
    ).toMatchObject({
      editingMovie: target,
      draft: toDraft(target),
      error: null,
      drawerOpen: true,
    });
  });

  it("CLOSE_DRAWER closes the drawer", () => {
    expect(
      moviesReducer({ ...base, drawerOpen: true }, { type: "CLOSE_DRAWER" })
        .drawerOpen,
    ).toBe(false);
  });

  it("UPDATE_DRAFT changes only the given field", () => {
    const state = moviesReducer(base, {
      type: "UPDATE_DRAFT",
      field: "title",
      value: "New",
    });
    expect(state.draft).toEqual({ ...EMPTY_DRAFT, title: "New" });
  });

  it("SET_ERROR stores the message", () => {
    expect(
      moviesReducer(base, { type: "SET_ERROR", message: "bad" }).error,
    ).toBe("bad");
  });

  it("SAVE_START sets saving and clears the error", () => {
    expect(moviesReducer(base, { type: "SAVE_START" })).toMatchObject({
      saving: true,
      error: null,
    });
  });

  it("SAVE_SUCCESS prepends a created movie and closes the drawer", () => {
    const state = moviesReducer(
      { ...base, movies: [movie("m1")], saving: true, drawerOpen: true },
      { type: "SAVE_SUCCESS", movie: movie("m2"), isUpdate: false },
    );
    expect(state.movies.map((m) => m.id)).toEqual(["m2", "m1"]);
    expect(state).toMatchObject({ saving: false, drawerOpen: false });
  });

  it("SAVE_SUCCESS replaces an updated movie in place", () => {
    const state = moviesReducer(
      { ...base, movies: [movie("m1"), movie("m2")], saving: true },
      { type: "SAVE_SUCCESS", movie: movie("m2", "Renamed"), isUpdate: true },
    );
    expect(state.movies.map((m) => m.title)).toEqual(["Movie m1", "Renamed"]);
  });

  it("SAVE_FAILURE stores the message and stops saving", () => {
    expect(
      moviesReducer(
        { ...base, saving: true },
        { type: "SAVE_FAILURE", message: "boom" },
      ),
    ).toMatchObject({ error: "boom", saving: false });
  });

  it("SET_SLOW_DATABASE toggles the slow-database flag", () => {
    const on = moviesReducer(base, { type: "SET_SLOW_DATABASE", value: true });
    expect(on.slowDatabase).toBe(true);
    expect(
      moviesReducer(on, { type: "SET_SLOW_DATABASE", value: false })
        .slowDatabase,
    ).toBe(false);
  });
});
