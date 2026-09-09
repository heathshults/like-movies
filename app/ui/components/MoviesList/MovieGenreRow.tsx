"use client";

import * as React from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import MovieRoundedIcon from "@mui/icons-material/MovieRounded";

import type { MovieCatalogItem } from "../../../api/data/schema";

const CARD_HEIGHT = 400;
const CARD_WIDTH = Math.round((CARD_HEIGHT * 9) / 16); // 9:16 poster ratio

export interface MovieGenreRowProps {
  genre: string;
  movies: MovieCatalogItem[];
  hasMore: boolean;
  loading: boolean;
  selectedId: string | null;
  onSelectMovie: (movie: MovieCatalogItem) => void;
  onLoadMore: () => void;
}

export default function MovieGenreRow({
  genre,
  movies,
  hasMore,
  loading,
  selectedId,
  onSelectMovie,
  onLoadMore,
}: MovieGenreRowProps) {
  const sentinelRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || loading) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) onLoadMore();
      },
      { root: sentinel.parentElement, rootMargin: "0px 600px 0px 0px" },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loading, onLoadMore]);

  return (
    <Box sx={{ mb: 4 }}>
      <Typography variant="h6" sx={{ mb: 1.5, fontWeight: 600 }}>
        {genre}
      </Typography>
      <Box
        className="MoviesList-row"
        sx={{ display: "flex", gap: 2, overflowX: "auto", pb: 1 }}
      >
        {movies.map((movie) => (
          <Box
            key={movie.id}
            onClick={() => onSelectMovie(movie)}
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
              background: `linear-gradient(135deg, hsla(0, 0%, 0%, 0.91) 32%, hsla(0, 0%, 0%, 0) 100%), url(${movie.posterUrl}) center / cover no-repeat`,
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
              {movie.releaseDate ? `${movie.releaseDate} • ` : ""}
              {movie.durationMinutes} min
            </Typography>
          </Box>
        ))}
        {hasMore && (
          <Box
            ref={sentinelRef}
            sx={{
              flex: `0 0 ${CARD_WIDTH}px`,
              height: CARD_HEIGHT,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Button variant="outlined" onClick={onLoadMore} disabled={loading}>
              {loading ? "Loading..." : "Load more"}
            </Button>
          </Box>
        )}
      </Box>
    </Box>
  );
}
