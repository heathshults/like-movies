import type { MovieCatalogItem } from "../../api/data/schema";
import { GENRES } from "../../config/genres";

export const EMPTY_DRAFT: {
  title: string;
  genre: string;
  releaseDate: string;
  durationMinutes: string;
  description: string;
  tags: string;
  videoUrl: string;
  posterUrl: string;
} = {
  title: "",
  genre: GENRES[0],
  releaseDate: "",
  durationMinutes: "",
  description: "",
  tags: "",
  videoUrl: "",
  posterUrl: "",
};

export type MovieDraft = typeof EMPTY_DRAFT;

export function toDraft(movie: MovieCatalogItem): MovieDraft {
  return {
    title: movie.title,
    genre: movie.genre,
    releaseDate: movie.releaseDate,
    durationMinutes: String(movie.durationMinutes),
    description: movie.description,
    tags: movie.tags.join(", "),
    videoUrl: movie.videoUrl,
    posterUrl: movie.posterUrl,
  };
}

export interface MoviesState {
  movies: MovieCatalogItem[];
  drawerOpen: boolean;
  editingMovie: MovieCatalogItem | null;
  draft: MovieDraft;
  loading: boolean;
  saving: boolean;
  slowDatabase: boolean;
  error: string | null;
}

export const initialMoviesState: MoviesState = {
  movies: [],
  drawerOpen: false,
  editingMovie: null,
  draft: EMPTY_DRAFT,
  loading: true,
  saving: false,
  slowDatabase: false,
  error: null,
};

export type MoviesAction =
  | { type: "LOAD_START" }
  | { type: "LOAD_SUCCESS"; movies: MovieCatalogItem[] }
  | { type: "LOAD_FAILURE"; message: string }
  | { type: "OPEN_CREATE" }
  | { type: "OPEN_EDIT"; movie: MovieCatalogItem }
  | { type: "CLOSE_DRAWER" }
  | { type: "UPDATE_DRAFT"; field: keyof MovieDraft; value: string }
  | { type: "SET_ERROR"; message: string }
  | { type: "SAVE_START" }
  // isUpdate is captured when the save starts; the drawer may change while the request is in flight.
  | { type: "SAVE_SUCCESS"; movie: MovieCatalogItem; isUpdate: boolean }
  | { type: "SAVE_FAILURE"; message: string }
  | { type: "SET_SLOW_DATABASE"; value: boolean };

export function moviesReducer(
  state: MoviesState,
  action: MoviesAction,
): MoviesState {
  switch (action.type) {
    case "LOAD_START":
      return { ...state, loading: true, error: null };
    case "LOAD_SUCCESS":
      return { ...state, movies: action.movies, loading: false };
    case "LOAD_FAILURE":
      return { ...state, error: action.message, loading: false };
    case "OPEN_CREATE":
      return {
        ...state,
        editingMovie: null,
        draft: EMPTY_DRAFT,
        error: null,
        drawerOpen: true,
      };
    case "OPEN_EDIT":
      return {
        ...state,
        editingMovie: action.movie,
        draft: toDraft(action.movie),
        error: null,
        drawerOpen: true,
      };
    case "CLOSE_DRAWER":
      return { ...state, drawerOpen: false };
    case "UPDATE_DRAFT":
      return {
        ...state,
        draft: { ...state.draft, [action.field]: action.value },
      };
    case "SET_ERROR":
      return { ...state, error: action.message };
    case "SAVE_START":
      return { ...state, saving: true, error: null };
    case "SAVE_SUCCESS":
      return {
        ...state,
        movies: action.isUpdate
          ? state.movies.map((movie) =>
              movie.id === action.movie.id ? action.movie : movie,
            )
          : [action.movie, ...state.movies],
        drawerOpen: false,
        saving: false,
      };
    case "SAVE_FAILURE":
      return { ...state, error: action.message, saving: false };
    case "SET_SLOW_DATABASE":
      return { ...state, slowDatabase: action.value };
  }
}
