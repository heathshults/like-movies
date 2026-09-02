"use client";

import * as React from "react";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import SearchIcon from "@mui/icons-material/Search";
import MovieRoundedIcon from "@mui/icons-material/MovieRounded";

import "./MoviesList.css";
import { fetchMovies } from "../../../services/movieCatalogClient.svc";
import type { MovieCatalogItem } from "../../../api/data/schema";

const CARD_HEIGHT = 400;
const CARD_WIDTH = Math.round((CARD_HEIGHT * 9) / 16); // 9:16 poster ratio

export interface MoviesListProps {
  onSelectMovie?: (movie: MovieCatalogItem) => void;
}

// Deterministic accent hue per genre so cards look distinct without real poster art.
function genreHue(genre: string): number {
  let hash = 0;
  for (let i = 0; i < genre.length; i++) {
    hash = genre.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash) % 360;
}

export default function MoviesList({ onSelectMovie }: MoviesListProps) {
  const [movies, setMovies] = React.useState<MovieCatalogItem[]>([]);
  const [search, setSearch] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    fetchMovies()
      .then((data) => {
        if (!cancelled) setMovies(data);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const moviesByGenre = React.useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = term
      ? movies.filter(
          (movie) =>
            movie.title.toLowerCase().includes(term) ||
            movie.tags.some((tag) => tag.toLowerCase().includes(term)),
        )
      : movies;

    const grouped = new Map<string, MovieCatalogItem[]>();
    for (const movie of filtered) {
      const group = grouped.get(movie.genre) ?? [];
      group.push(movie);
      grouped.set(movie.genre, group);
    }
    return grouped;
  }, [movies, search]);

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
          placeholder="Search movies or genres..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </Box>

      {loading && (
        <Typography sx={{ color: "text.secondary" }}>
          Loading catalog...
        </Typography>
      )}

      {!loading && moviesByGenre.size === 0 && (
        <Typography sx={{ color: "text.secondary" }}>
          No movies match your search.
        </Typography>
      )}

      {Array.from(moviesByGenre.entries()).map(([genre, genreMovies]) => (
        <Box key={genre} sx={{ mb: 4 }}>
          <Typography variant="h6" sx={{ mb: 1.5, fontWeight: 600 }}>
            {genre}
          </Typography>
          <Box
            className="MoviesList-row"
            sx={{ display: "flex", gap: 2, overflowX: "auto", pb: 1 }}
          >
            {genreMovies.map((movie) => (
              <Box
                key={movie.id}
                onClick={() => handleSelect(movie)}
                sx={{
                  flex: `0 0 ${CARD_WIDTH}px`,
                  width: CARD_WIDTH,
                  height: CARD_HEIGHT,
                  borderRadius: 1.5,
                  cursor: "pointer",
                  position: "relative",
                  overflow: "hidden",
                  border:
                    selectedId === movie.id
                      ? "3px solid #e50914"
                      : "3px solid transparent",
                  transition: "transform 150ms ease, border-color 150ms ease",
                  "&:hover": { transform: "scale(1.04)", zIndex: 1 },
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "flex-end",
                  color: "#fff",
                  p: 1.5,
                }}
                style={{
                  background: `linear-gradient(160deg, hsla(${genreHue(movie.genre)}, 60%, 32%, 0.8), rgba(20, 20, 20, 0.8)), url(/img/movies.jpg) center / cover no-repeat`,
                }}
              >
                <MovieRoundedIcon
                  sx={{
                    position: "absolute",
                    top: 12,
                    right: 12,
                    opacity: 0.5,
                  }}
                />
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: 600, lineHeight: 1.2 }}
                >
                  {movie.title}
                </Typography>
                <Typography variant="caption" sx={{ opacity: 0.75 }}>
                  {movie.durationMinutes} min
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
