"use client";

import * as React from "react";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import SearchIcon from "@mui/icons-material/Search";

import "./MoviesList.css";
import MovieGenreRow from "./MovieGenreRow";
import { fetchMoviesByGenre } from "../../../services/movieCatalogClient.svc";
import type { MovieCatalogItem } from "../../../api/data/schema";
import { GENRES } from "../../../config/genres";

const PAGE_SIZE = 15;

interface GenreRowState {
  items: MovieCatalogItem[];
  page: number;
  hasMore: boolean;
  loading: boolean;
}

export interface MoviesListProps {
  onSelectMovie?: (movie: MovieCatalogItem) => void;
}

export default function MoviesList({ onSelectMovie }: MoviesListProps) {
  // One paginated row per genre — the catalog holds 250k+ movies, so we never load it all at once.
  const [rows, setRows] = React.useState<Record<string, GenreRowState>>(() =>
    Object.fromEntries(
      GENRES.map((genre) => [
        genre,
        { items: [], page: 0, hasMore: true, loading: true },
      ]),
    ),
  );
  const [search, setSearch] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const loadMore = React.useCallback((genre: string, page: number) => {
    setRows((prev) => ({
      ...prev,
      [genre]: { ...prev[genre], loading: true },
    }));
    fetchMoviesByGenre(genre, page, PAGE_SIZE).then(({ items, hasMore }) => {
      setRows((prev) => ({
        ...prev,
        [genre]: {
          items: page === 1 ? items : [...prev[genre].items, ...items],
          page,
          hasMore,
          loading: false,
        },
      }));
    });
  }, []);

  React.useEffect(() => {
    GENRES.forEach((genre) => loadMore(genre, 1));
  }, [loadMore]);

  const term = search.trim().toLowerCase();
  const visibleGenres = GENRES.map((genre) => {
    const row = rows[genre];
    const items = term
      ? row.items.filter(
          (movie) =>
            movie.title.toLowerCase().includes(term) ||
            movie.tags.some((tag) => tag.toLowerCase().includes(term)),
        )
      : row.items;
    return { genre, row, items };
  }).filter(({ items, row }) => items.length > 0 || row.loading);

  const handleSelect = (movie: MovieCatalogItem) => {
    setSelectedId(movie.id);
    onSelectMovie?.(movie);
  };

  return (
    <Box className="MoviesList" sx={{ px: { xs: 2, md: 4 }, py: 3 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          mb: 4,
          maxWidth: 480,
        }}
      >
        <SearchIcon sx={{ color: "text.secondary" }} />
        <TextField
          fullWidth
          size="small"
          placeholder="Search movies or genres... (searches loaded titles only)"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </Box>

      {visibleGenres.length === 0 && (
        <Typography sx={{ color: "text.secondary" }}>
          No movies match your search.
        </Typography>
      )}

      {visibleGenres.map(({ genre, row, items }) => (
        <MovieGenreRow
          key={genre}
          genre={genre}
          movies={items}
          hasMore={!term && row.hasMore}
          loading={row.loading}
          selectedId={selectedId}
          onSelectMovie={handleSelect}
          onLoadMore={() => loadMore(genre, row.page + 1)}
        />
      ))}
    </Box>
  );
}
