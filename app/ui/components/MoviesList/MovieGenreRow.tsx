"use client";

import * as React from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import MovieRoundedIcon from "@mui/icons-material/MovieRounded";
import ErrorBoundary from "@/app/components/ErrorBoundary/page";

import type { MovieCatalogItem } from "../../../api/data/schema";
import {
  dragScrollLeft,
  hasDragStarted,
  keyToDirection,
  pageScrollAmount,
  scrollEdges,
  type ScrollDirection,
} from "./row-scroll";

const CARD_HEIGHT = 400;
const CARD_WIDTH = Math.round((CARD_HEIGHT * 9) / 16); // 9:16 poster ratio
const CARD_GAP = 16;
const CARD_STEP = CARD_WIDTH + CARD_GAP;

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
  readonly genre: string;
  readonly movies: MovieCatalogItem[];
  readonly hasMore: boolean;
  readonly loading: boolean;
  readonly selectedId: string | null;
  readonly onSelectMovie: (movie: MovieCatalogItem) => void;
  readonly onLoadMore: () => void;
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
  const dragRef = React.useRef<{
    startX: number;
    startScrollLeft: number;
    dragging: boolean;
  } | null>(null);
  const suppressClickRef = React.useRef(false);
  const [edges, setEdges] = React.useState({
    canScrollLeft: false,
    canScrollRight: false,
  });

  const updateEdges = React.useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    setEdges(scrollEdges(row.scrollLeft, row.clientWidth, row.scrollWidth));
  }, []);

  const scrollRow = (direction: ScrollDirection, amount: number) => {
    rowRef.current?.scrollBy({ left: direction * amount, behavior: "smooth" });
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    // Touch and pen already scroll natively; only mouse needs drag emulation.
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    suppressClickRef.current = false;
    dragRef.current = {
      startX: event.clientX,
      startScrollLeft: event.currentTarget.scrollLeft,
      dragging: false,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const row = event.currentTarget;
    if (!drag) return;
    if (!drag.dragging) {
      if (!hasDragStarted(drag.startX, event.clientX)) return;
      drag.dragging = true;
      row.classList.add("is-dragging");
      row.setPointerCapture(event.pointerId);
    }
    row.scrollLeft = dragScrollLeft(
      drag.startScrollLeft,
      drag.startX,
      event.clientX,
    );
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag?.dragging) return;
    suppressClickRef.current = true;
    const row = event.currentTarget;
    row.classList.remove("is-dragging");
    if (row.hasPointerCapture(event.pointerId)) {
      row.releasePointerCapture(event.pointerId);
    }
  };

  const handleClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const direction = keyToDirection(event.key);
    if (!direction) return;
    event.preventDefault();
    scrollRow(direction, CARD_STEP);
  };

  const handleScroll = () => {
    const row = rowRef.current;
    if (!row) return;
    updateEdges();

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
    updateEdges();
  }, [movies.length, updateEdges]);

  React.useEffect(() => {
    rowRef.current?.scrollTo({ left: 0, behavior: "instant" });
    window.addEventListener("resize", updateEdges);
    return () => window.removeEventListener("resize", updateEdges);
  }, [updateEdges]);

  const arrowSx = {
    position: "absolute",
    top: "50%",
    transform: "translateY(-50%)",
    zIndex: 2,
    color: "#fff",
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    "&:hover": { backgroundColor: "rgba(0, 0, 0, 0.85)" },
  } as const;

  return (
    <ErrorBoundary>
      <Box sx={{ mb: 4, width: "100%" }}>
        <Typography variant="h6" sx={{ mb: 1.5, fontWeight: 600 }}>
          {genre}
        </Typography>
        <Box className="MoviesList-rowFrame" sx={{ position: "relative" }}>
          {edges.canScrollLeft && (
            <IconButton
              className="MoviesList-arrow"
              aria-label={`Scroll ${genre} left`}
              onClick={() =>
                scrollRow(
                  -1,
                  pageScrollAmount(rowRef.current?.clientWidth ?? 0, CARD_STEP),
                )
              }
              sx={{ ...arrowSx, left: 4 }}
            >
              <ChevronLeftRoundedIcon />
            </IconButton>
          )}
          {edges.canScrollRight && (
            <IconButton
              className="MoviesList-arrow"
              aria-label={`Scroll ${genre} right`}
              onClick={() =>
                scrollRow(
                  1,
                  pageScrollAmount(rowRef.current?.clientWidth ?? 0, CARD_STEP),
                )
              }
              sx={{ ...arrowSx, right: 4 }}
            >
              <ChevronRightRoundedIcon />
            </IconButton>
          )}
          <Box
            ref={rowRef}
            className="MoviesList-row"
            role="region"
            aria-label={`${genre} movies`}
            tabIndex={0}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onClickCapture={handleClickCapture}
            onDragStart={(event) => event.preventDefault()}
            sx={{
              display: "flex",
              gap: `${CARD_GAP}px`,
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
                        transition:
                          "transform 150ms ease, border-color 150ms ease",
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
                <Button
                  variant="outlined"
                  onClick={onLoadMore}
                  disabled={loading}
                >
                  {loading ? "Loading..." : "Load more"}
                </Button>
              </Box>
            )}
          </Box>
        </Box>
      </Box>
    </ErrorBoundary>
  );
}
