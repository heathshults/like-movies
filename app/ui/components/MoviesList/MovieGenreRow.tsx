"use client";

import * as React from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import MovieRoundedIcon from "@mui/icons-material/MovieRounded";

import type { MovieCatalogItem } from "../../../api/data/schema";

const CARD_HEIGHT = 400;
const CARD_WIDTH = Math.round((CARD_HEIGHT * 9) / 16); // 9:16 poster ratio

function normalizePosterUrl(posterUrl: string) {
  if (!posterUrl.startsWith("/api/posters?path=")) return posterUrl;

  const encodedPath = posterUrl.slice("/api/posters?path=".length);
  const path = decodeURIComponent(encodedPath);
  const segments = path
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment));
  return `/api/posters/${segments.join("/")}`;
}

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
  const rowRef = React.useRef<HTMLDivElement | null>(null);
  const endTriggerArmedRef = React.useRef(true);

  const handleScroll = () => {
    const row = rowRef.current;
    if (!row) return;

    const reachedEnd =
      row.scrollLeft + row.clientWidth >= row.scrollWidth - CARD_WIDTH / 2;

    if (!reachedEnd) {
      endTriggerArmedRef.current = true;
      return;
    }

    if (hasMore && !loading && endTriggerArmedRef.current) {
      endTriggerArmedRef.current = false;
      onLoadMore();
    }
  };

  React.useEffect(() => {
    endTriggerArmedRef.current = true;
  }, [movies.length]);

  React.useEffect(() => {
    rowRef.current?.scrollTo({ left: 0, behavior: "instant" });
  }, []);

  return (
    <Box sx={{ mb: 4, width: "100%" }}>
      <Typography variant="h6" sx={{ mb: 1.5, fontWeight: 600 }}>
        {genre}
      </Typography>
      <Box
        ref={rowRef}
        className="MoviesList-row"
        onScroll={handleScroll}
        sx={{
          display: "flex",
          gap: 2,
          overflowX: "auto",
          pb: 1,
          direction: "ltr",
          width: "100%",
        }}
      >
        {movies.length === 0 && loading
          ? Array.from({ length: 5 }, (_, index) => (
              <Skeleton
                key={`movie-skeleton-${index}`}
                variant="rounded"
                animation="wave"
                sx={{
                  flex: `0 0 ${CARD_WIDTH}px`,
                  width: CARD_WIDTH,
                  height: CARD_HEIGHT,
                  borderRadius: 1.5,
                }}
              />
            ))
          : movies.map((movie) => {
              // Existing documents may still contain the pre-migration poster URL.
              // Normalize it at the display boundary while the data is reseeded.
              const posterUrl = normalizePosterUrl(movie.posterUrl);
              return (
                <Box
                  key={movie.id}
                  onClick={() => onSelectMovie(movie)}
                  className="MoviesList-card"
                  sx={{
                    flex: `0 0 ${CARD_WIDTH}px`,
                    width: CARD_WIDTH,
                    height: CARD_HEIGHT,
                    borderRadius: 1.5,
                    cursor: "pointer",
                    position: "relative",
                    overflow: "hidden",
                    outline:
                      selectedId === movie.id
                        ? "3px solid #0078D2"
                        : "3px solid #111",
                    transition: "transform 150ms ease, border-color 150ms ease",
                    "&::after": {
                      content: '""',
                      position: "absolute",
                      inset: 0,
                      background:
                        "linear-gradient(108deg,  rgba(0, 0, 0, 0.79) 45%, rgba(0, 0, 0, 0) 100%)",
                      opacity: 1,
                      transition: "opacity .25s ease",
                      pointerEvents: "none",
                    },
                    "&:hover": {
                      transform: "scale(1.04)",
                      zIndex: 1,
                      outline: "3px solid #e50914",
                    },
                    "&:hover::after": { opacity: 0 },
                    "&:focus": { outline: "3px solid #e50914" },
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "flex-end",
                    color: "#fff",
                    p: 1.5,
                  }}
                  style={{
                    backgroundImage: `url(${posterUrl})`,
                    backgroundPosition: "center center",
                    backgroundSize: "cover",
                    backgroundRepeat: "no-repeat",
                  }}
                >
                  <MovieRoundedIcon
                    sx={{
                      position: "absolute",
                      top: 12,
                      right: 12,
                      opacity: 0.2,
                      zIndex: 1,
                      fill: "#d5b513b3",
                    }}
                  />
                  <Typography
                    variant="subtitle2"
                    sx={{ fontWeight: 600, lineHeight: 1.2, zIndex: 1 }}
                  >
                    {movie.title}
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{ opacity: 0.75, zIndex: 1 }}
                  >
                    {movie.releaseDate ? `${movie.releaseDate} • ` : ""}
                    {movie.durationMinutes} min
                  </Typography>
                </Box>
              );
            })}
        {hasMore && (
          <Box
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
