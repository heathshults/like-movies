"use client";

import * as React from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import SearchIcon from "@mui/icons-material/Search";
import AccessTimeIcon from "@mui/icons-material/AccessTime";

import "./MoviesList.css";
import MovieGenreRow from "./MovieGenreRow";
import {
  fetchMoviesByGenre,
  fetchUserRecommendations,
} from "../../../services/movieCatalogClient.svc";
import type { MovieCatalogItem } from "../../../api/data/schema";
import { GENRES } from "../../../config/genres";
import { isPlaceholderPoster } from "../../../lib/poster";
import { useSession } from "../../SessionContext";
import { useDatabaseSelection } from "../../DatabaseSelectionContext";

const PAGE_SIZE = 15;

interface GenreRowState {
  items: MovieCatalogItem[];
  page: number;
  hasMore: boolean;
  loading: boolean;
}

const createInitialRows = (): Record<string, GenreRowState> =>
  Object.fromEntries(
    GENRES.map((genre) => [
      genre,
      { items: [], page: 0, hasMore: true, loading: true },
    ]),
  );

export interface MoviesListProps {
  onSelectMovie?: (movie: MovieCatalogItem) => void;
}

export default function MoviesList({
  onSelectMovie,
}: Readonly<MoviesListProps>) {
  // One paginated row per genre — the catalog holds 250k+ movies, so we never load it all at once.
  const [rows, setRows] = React.useState(createInitialRows);
  const { session, updatePlayback, userId } = useSession();
  const { dataStore, servingStore } = useDatabaseSelection();
  const storeRef = React.useRef(dataStore);
  const servingStoreRef = React.useRef(servingStore);

  const [search, setSearch] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [selectedMovie, setSelectedMovie] =
    React.useState<MovieCatalogItem | null>(null);
  const [recommendations, setRecommendations] = React.useState<
    MovieCatalogItem[]
  >([]);

  React.useEffect(() => {
    servingStoreRef.current = servingStore;
  }, [servingStore]);
  const [recommendationsLoading, setRecommendationsLoading] =
    React.useState(true);
  const loadingGenresRef = React.useRef(new Set<string>());
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const initialSeekDoneRef = React.useRef(false);

  const currentPlayback = session?.currentPlayback;

  // Find movie corresponding to current playback across all loaded rows
  const continueWatchingMovie = React.useMemo(() => {
    if (!currentPlayback?.movieId) return null;
    for (const genre of GENRES) {
      const match = rows[genre]?.items.find(
        (m) => m.id === currentPlayback.movieId,
      );
      if (match) return match;
    }
    return null;
  }, [currentPlayback, rows]);

  const loadMore = React.useCallback(
    (genre: string, page: number) => {
      const loadKey = `${dataStore}:${genre}`;
      if (loadingGenresRef.current.has(loadKey)) return;

      loadingGenresRef.current.add(loadKey);
      setRows((prev) => ({
        ...prev,
        [genre]: { ...prev[genre], loading: true },
      }));
      const startedAt = performance.now();
      let failure: "timeout" | "error" | undefined;
      // Responses from a store that is no longer selected must not touch the rows.
      const isCurrent = () => storeRef.current === dataStore;
      fetchMoviesByGenre(dataStore, genre, page, PAGE_SIZE)
        .then(({ items, hasMore }) => {
          if (!isCurrent()) return;
          setRows((prev) => {
            const existingIds = new Set(
              page === 1 ? [] : prev[genre].items.map((movie) => movie.id),
            );
            const uniqueItems = items.filter((movie) => {
              if (existingIds.has(movie.id)) return false;
              existingIds.add(movie.id);
              return true;
            });

            return {
              ...prev,
              [genre]: {
                items:
                  page === 1
                    ? uniqueItems
                    : [...prev[genre].items, ...uniqueItems],
                page,
                hasMore,
                loading: false,
              },
            };
          });
        })
        .catch((error: unknown) => {
          console.error(`Failed to load ${genre} movies`, error);
          failure =
            error instanceof Error && /timed out/i.test(error.message)
              ? "timeout"
              : "error";
          if (!isCurrent()) return;
          setRows((prev) => ({
            ...prev,
            [genre]: { ...prev[genre], loading: false },
          }));
        })
        .finally(() => {
          globalThis.reportPerformance(
            "fetchMoviesByGenre",
            performance.now() - startedAt,
            {
              genre,
              page,
              store: servingStoreRef.current ?? dataStore,
              ...(failure && { result: failure }),
            },
          );
          loadingGenresRef.current.delete(loadKey);
        });
    },
    [dataStore],
  );

  async function resetStates(statetoReset: string): Promise<string> {
    return new Promise((resolve, reject) => {
      try {
        if (statetoReset === "all") {
          setRows(createInitialRows());
          setRecommendations([]);
        }
        if (statetoReset === "rows") {
          setRows(createInitialRows());
        }
        if (statetoReset === "recommendations") {
          setRecommendations([]);
        }
        return resolve("states reset successfully");
      } catch (error) {
        return reject(error);
      }
    });
  }

  // Runs on mount and whenever the selected store changes (loadMore is keyed on it).
  React.useEffect(() => {
    storeRef.current = dataStore;

    void resetStates("all").catch((error) => console.error(error));

    GENRES.forEach((genre) => loadMore(genre, 1));
  }, [dataStore, loadMore]);

  React.useEffect(() => {
    if (!userId) return;
    let ignore = false;
    async function loadRecommendations(): Promise<void> {
      try {
        setRecommendationsLoading(true);
        const data = await fetchUserRecommendations(dataStore, userId);
        if (!ignore) {
          setRecommendations(data);
        }
      } catch (err) {
        if (!ignore) {
          console.warn("Failed to load recommendations", err);
        }
      } finally {
        if (!ignore) {
          setRecommendationsLoading(false);
        }
      }
    }
    loadRecommendations();
    return () => {
      ignore = true;
    };
  }, [userId, dataStore]);

  // Fallback "For You" list if backend returns empty or cold start
  const forYouMovies = React.useMemo(() => {
    const withPoster = recommendations.filter(
      (movie) => !isPlaceholderPoster(movie.posterUrl),
    );
    if (withPoster.length > 0) return withPoster;
    // Curate top items from popular genres (Sci-Fi, Drama, Action)
    const fallback: MovieCatalogItem[] = [];
    for (const g of ["Sci-Fi", "Drama", "Action"]) {
      if (rows[g]?.items) {
        fallback.push(...rows[g].items.slice(0, 4));
      }
    }
    return fallback;
  }, [recommendations, rows]);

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

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const handleSelect = (movie: MovieCatalogItem) => {
    initialSeekDoneRef.current = false;
    setSelectedId(movie.id);
    setSelectedMovie(movie);
    onSelectMovie?.(movie);
  };

  const handleVideoLoadedMetadata = () => {
    if (!videoRef.current || !selectedMovie || initialSeekDoneRef.current)
      return;
    if (
      currentPlayback &&
      currentPlayback.movieId === selectedMovie.id &&
      currentPlayback.lastPositionSeconds > 0
    ) {
      videoRef.current.currentTime = currentPlayback.lastPositionSeconds;
    }
    initialSeekDoneRef.current = true;
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current || !selectedMovie) return;
    updatePlayback(selectedMovie.id, videoRef.current.currentTime);
  };

  const handleVideoPause = () => {
    if (!videoRef.current || !selectedMovie) return;
    updatePlayback(selectedMovie.id, videoRef.current.currentTime);
  };

  return (
    <Box
      className="MoviesList"
      sx={{ width: "100%", px: { xs: 2, md: 4 }, py: 3 }}
    >
      <Box
        sx={{
          display: "flex",
          position: "relative",
          alignItems: "center",
          textAlign: "right",
          justifyContent: "right",
          justifySelf: "self-end",
          gap: 1,
          mb: 4,
          width: "480px",
        }}
      >
        <SearchIcon
          sx={{
            position: "absolute",
            right: 8,
            top: "50%",
            zIndex: 100,
            transform: "translateY(-50%)",
            color: "text.primary",
            fill: "#fff",
            opacity: 0.5,
          }}
        />
        <TextField
          fullWidth
          size="small"
          placeholder="Search movies or genres... (searches loaded titles only)"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </Box>

      {/* Continue Watching State Card */}
      {!term && currentPlayback && (
        <Box sx={{ mb: 4 }}>
          <Typography
            variant="h6"
            sx={{
              mb: 1.5,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 1,
            }}
          >
            <AccessTimeIcon color="primary" fontSize="small" /> Continue
            Watching
          </Typography>
          <Card
            variant="outlined"
            sx={{
              display: "flex",
              flexDirection: { xs: "column", sm: "row" },
              alignItems: "center",
              justifyContent: "space-between",
              p: 2,
              gap: 2,
              backgroundColor: "rgba(18, 18, 18, 0.75)",
              backdropFilter: "blur(6px)",
              borderColor: "rgba(255, 255, 255, 0.12)",
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 2,
                width: "100%",
              }}
            >
              <Box sx={{ flexGrow: 1 }}>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    mb: 0.5,
                  }}
                >
                  <Typography
                    variant="subtitle1"
                    sx={{ fontWeight: 600, color: "#fff" }}
                  >
                    {continueWatchingMovie?.title ?? "Recently Watched Title"}
                  </Typography>
                  {continueWatchingMovie && (
                    <Chip
                      size="small"
                      label={continueWatchingMovie.genre}
                      sx={{ height: 20, fontSize: "0.75rem" }}
                    />
                  )}
                </Box>
                <Typography
                  variant="body2"
                  sx={{ color: "text.secondary", mb: 1 }}
                >
                  Paused at {formatTime(currentPlayback.lastPositionSeconds)}
                  {continueWatchingMovie?.durationMinutes
                    ? ` of ${continueWatchingMovie.durationMinutes} mins`
                    : ""}
                </Typography>
                <LinearProgress
                  variant="determinate"
                  value={
                    continueWatchingMovie?.durationMinutes
                      ? Math.min(
                          100,
                          (currentPlayback.lastPositionSeconds /
                            (continueWatchingMovie.durationMinutes * 60)) *
                            100,
                        )
                      : 35
                  }
                  sx={{
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: "rgba(255, 255, 255, 0.1)",
                    "& .MuiLinearProgress-bar": { backgroundColor: "#0078D2" },
                  }}
                />
              </Box>
            </Box>
            <Button
              variant="contained"
              startIcon={<PlayArrowIcon />}
              onClick={() => {
                if (continueWatchingMovie) {
                  handleSelect(continueWatchingMovie);
                } else if (currentPlayback.movieId) {
                  // Fallback stub if movie metadata not yet in memory
                  handleSelect({
                    id: currentPlayback.movieId,
                    title: "Resume Movie",
                    genre: "Action",
                    durationMinutes: 120,
                    releaseDate: "2024-01-01",
                    videoUrl: "/video/sample-video.mov",
                    posterUrl: "",
                    description: "Resuming your saved inflight session.",
                    tags: [],
                    recommendations: [],
                    _ts: 0,
                  });
                }
              }}
              sx={{
                flexShrink: 0,
                backgroundColor: "#0078D2",
                "&:hover": { backgroundColor: "#005ea6" },
                minWidth: 140,
              }}
            >
              Resume
            </Button>
          </Card>
        </Box>
      )}

      {/* For You Recommendation Row */}
      {!term && forYouMovies.length > 0 && (
        <Box sx={{ mb: 2 }}>
          <MovieGenreRow
            genre="⭐ For You"
            movies={forYouMovies}
            hasMore={false}
            loading={recommendationsLoading && forYouMovies.length === 0}
            selectedId={selectedId}
            onSelectMovie={handleSelect}
            onLoadMore={() => {}}
          />
        </Box>
      )}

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

      <Dialog
        open={selectedMovie !== null}
        onClose={() => setSelectedMovie(null)}
        fullWidth
        maxWidth="md"
        aria-labelledby="movie-video-dialog-title"
        slotProps={{
          backdrop: {
            sx: {
              backdropFilter: "blur(8px)",
              backgroundColor: "rgba(0, 0, 0, 0.55)",
            },
          },
          paper: {
            sx: {
              backgroundColor: "#050505ff",
              color: "#fff",
            },
          },
        }}
      >
        <DialogTitle id="movie-video-dialog-title" sx={{ pr: 6 }}>
          {selectedMovie?.title ?? "Movie preview"}
          <IconButton
            aria-label="Close video"
            onClick={() => setSelectedMovie(null)}
            sx={{ position: "absolute", right: 8, top: 8 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ p: { xs: 1, sm: 2 } }}>
          {selectedMovie && (
            <Box>
              <Box
                component="video"
                ref={videoRef}
                key={selectedMovie.id}
                src="/video/sample-video.mov"
                controls
                autoPlay
                playsInline
                onLoadedMetadata={handleVideoLoadedMetadata}
                onTimeUpdate={handleTimeUpdate}
                onPause={handleVideoPause}
                sx={{ display: "block", width: "100%", maxHeight: "55vh" }}
              />

              <Box sx={{ mt: 2, px: 1 }}>
                <Typography
                  variant="body2"
                  sx={{ color: "text.secondary", mb: 2 }}
                >
                  {selectedMovie.description}
                </Typography>

                {/* More Like This Carousel / Recommendations */}
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: 600, mb: 1, color: "#fff" }}
                >
                  More Like This
                </Typography>
                <Box
                  sx={{ display: "flex", gap: 1.5, overflowX: "auto", pb: 1 }}
                >
                  {rows[selectedMovie.genre]?.items
                    .filter((m) => m.id !== selectedMovie.id)
                    .slice(0, 6)
                    .map((rec) => (
                      <Box
                        key={rec.id}
                        onClick={() => handleSelect(rec)}
                        sx={{
                          flex: "0 0 110px",
                          cursor: "pointer",
                          transition: "transform 0.2s",
                          "&:hover": { transform: "scale(1.05)" },
                        }}
                      >
                        <Box
                          component="img"
                          src={rec.posterUrl}
                          alt={rec.title}
                          sx={{
                            width: "100%",
                            height: 150,
                            objectFit: "cover",
                            borderRadius: 1,
                            backgroundColor: "#222",
                          }}
                        />
                        <Typography
                          variant="caption"
                          noWrap
                          sx={{ display: "block", mt: 0.5, color: "#ccc" }}
                        >
                          {rec.title}
                        </Typography>
                      </Box>
                    ))}
                </Box>
              </Box>
            </Box>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
