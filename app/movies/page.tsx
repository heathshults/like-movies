"use client";

import * as React from "react";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import {
  Alert,
  Box,
  Button,
  Drawer,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";

import type { MovieCatalogItem } from "../api/data/schema";
import { GENRES } from "../config/genres";
import { genId } from "../lib/genId";
import { useDatabaseSelection } from "../ui/DatabaseSelectionContext";

const SLOW_RESPONSE_MS = 2_000;
const EMPTY_DRAFT: {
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

type MovieDraft = typeof EMPTY_DRAFT;

function toDraft(movie: MovieCatalogItem): MovieDraft {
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

export default function MoviesPage() {
  const [movies, setMovies] = React.useState<MovieCatalogItem[]>([]);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editingMovie, setEditingMovie] =
    React.useState<MovieCatalogItem | null>(null);
  const [draft, setDraft] = React.useState<MovieDraft>(EMPTY_DRAFT);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [slowDatabase, setSlowDatabase] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [gridMounted, setGridMounted] = React.useState(false);
  const { dataStore } = useDatabaseSelection();
  const [databaseName, setDatabaseName] = React.useState(
    "EntertainmentSystemDB",
  );
  const [collectionName, setCollectionName] = React.useState("movieCatalog");

  const dataHeaders = React.useMemo(
    () => ({
      "X-Data-Store": dataStore,
      "X-Data-Database": databaseName,
      "X-Data-Collection": collectionName,
    }),
    [dataStore, databaseName, collectionName],
  );

  const runDatabaseRequest = React.useCallback(
    async <T,>(label: string, request: () => Promise<T>) => {
      const slowTimer = window.setTimeout(() => {
        console.warn(
          `Cosmos DB ${label} request exceeded ${SLOW_RESPONSE_MS}ms`,
        );
        setSlowDatabase(true);
      }, SLOW_RESPONSE_MS);

      try {
        return await request();
      } finally {
        window.clearTimeout(slowTimer);
      }
    },
    [],
  );

  const loadMovies = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await runDatabaseRequest("list", async () => {
        const response = await fetch("/api/movies/limit/500", {
          headers: dataHeaders,
        });
        if (!response.ok) throw new Error("Unable to load movies.");
        return response.json() as Promise<MovieCatalogItem[]>;
      });
      setMovies(result);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load movies.",
      );
    } finally {
      setLoading(false);
    }
  }, [dataHeaders, runDatabaseRequest]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => void loadMovies(), 0);
    return () => window.clearTimeout(timer);
  }, [loadMovies]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setGridMounted(true), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const openCreate = () => {
    setEditingMovie(null);
    setDraft(EMPTY_DRAFT);
    setError(null);
    setDrawerOpen(true);
  };

  const openEdit = (movie: MovieCatalogItem) => {
    setEditingMovie(movie);
    setDraft(toDraft(movie));
    setError(null);
    setDrawerOpen(true);
  };

  const updateDraft = (field: keyof MovieDraft, value: string) => {
    setDraft((currentDraft) => ({ ...currentDraft, [field]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const durationMinutes = Number(draft.durationMinutes);
    if (
      !draft.title.trim() ||
      !draft.releaseDate ||
      !Number.isFinite(durationMinutes)
    ) {
      setError("Title, release date, and duration are required.");
      return;
    }

    const payload = {
      ...draft,
      title: draft.title.trim(),
      durationMinutes,
      tags: draft.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    };

    setSaving(true);
    setError(null);
    try {
      const savedMovie = await runDatabaseRequest(
        editingMovie ? "update" : "create",
        async () => {
          const response = await fetch(
            editingMovie
              ? `/api/movies/genre/${encodeURIComponent(editingMovie.genre)}/${editingMovie.id}`
              : "/api/movies",
            {
              method: editingMovie ? "PATCH" : "POST",
              headers: {
                "Content-Type": "application/json",
                ...dataHeaders,
              },
              body: JSON.stringify({
                ...payload,
                dataStore,
                database: databaseName,
                collection: collectionName,
                ...(editingMovie ? {} : { id: `movie_${genId()}` }),
              }),
            },
          );
          if (!response.ok) {
            const body = await response.json().catch(() => null);
            throw new Error(body?.error ?? "Unable to save movie.");
          }
          return response.json() as Promise<MovieCatalogItem>;
        },
      );
      setMovies((currentMovies) =>
        editingMovie
          ? currentMovies.map((movie) =>
              movie.id === savedMovie.id ? savedMovie : movie,
            )
          : [savedMovie, ...currentMovies],
      );
      setDrawerOpen(false);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save movie.",
      );
    } finally {
      setSaving(false);
    }
  };

  const columns: GridColDef<MovieCatalogItem>[] = [
    { field: "title", headerName: "Title", flex: 1.4, minWidth: 180 },
    { field: "genre", headerName: "Genre", flex: 0.8, minWidth: 120 },
    {
      field: "releaseDate",
      headerName: "Release date",
      flex: 0.8,
      minWidth: 120,
    },
    {
      field: "durationMinutes",
      headerName: "Duration",
      flex: 0.6,
      minWidth: 100,
      valueFormatter: (value) => `${value} min`,
    },
    {
      field: "tags",
      headerName: "Tags",
      flex: 1,
      minWidth: 180,
      valueGetter: (_value, row) => row.tags.join(", "),
    },
  ];

  return (
    <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 1500, mx: "auto" }}>
      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          justifyContent: "space-between",
          alignItems: { sm: "center" },
          gap: 2,
          mb: 3,
        }}
      >
        <Box>
          <Typography variant="h4" component="h1">
            Movie Catalog
          </Typography>
          <Typography color="text.secondary">
            Choose the backing document store for this management view.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={openCreate}
        >
          Add movie
        </Button>
      </Box>
      <Paper sx={{ p: 2, mb: 3 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
          <TextField
            size="small"
            label="Database name"
            value={databaseName}
            onChange={(event) => setDatabaseName(event.target.value)}
          />
          <FormControl size="small" sx={{ minWidth: 220 }}>
            <InputLabel id="collection-label">Collection</InputLabel>
            <Select
              labelId="collection-label"
              value={collectionName}
              label="Collection"
              onChange={(event) => setCollectionName(event.target.value)}
            >
              <MenuItem value="movieCatalog">movieCatalog</MenuItem>
              <MenuItem value="userSessions">userSessions</MenuItem>
              <MenuItem value="users">users</MenuItem>
              <MenuItem value="wifiAccessPoints">wifiAccessPoints</MenuItem>
            </Select>
          </FormControl>
        </Stack>
      </Paper>

      {error && !drawerOpen && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ height: 680, width: "100%" }}>
        {gridMounted ? (
          <DataGrid
            rows={movies}
            columns={columns}
            loading={loading}
            showToolbar
            slotProps={{ toolbar: { showQuickFilter: true } }}
            pageSizeOptions={[25, 50, 100]}
            initialState={{
              pagination: { paginationModel: { pageSize: 25, page: 0 } },
              sorting: { sortModel: [{ field: "releaseDate", sort: "desc" }] },
            }}
            onRowClick={(params) => openEdit(params.row)}
            sx={{
              border: 0,
              "& .MuiDataGrid-row": { cursor: "pointer" },
            }}
          />
        ) : (
          <Box sx={{ p: 3 }}>
            <Typography color="text.secondary">
              Loading movie grid...
            </Typography>
          </Box>
        )}
      </Paper>

      <Drawer
        anchor="right"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      >
        <Box
          component="form"
          onSubmit={handleSubmit}
          sx={{ width: { xs: "100vw", sm: 440 }, p: 3 }}
        >
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              mb: 3,
            }}
          >
            <Typography variant="h6">
              {editingMovie ? "Update movie" : "Add movie"}
            </Typography>
            <IconButton
              aria-label="Close movie form"
              onClick={() => setDrawerOpen(false)}
            >
              <CloseIcon />
            </IconButton>
          </Box>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Title"
              value={draft.title}
              onChange={(event) => updateDraft("title", event.target.value)}
              required
            />
            <FormControl fullWidth disabled={Boolean(editingMovie)}>
              <InputLabel id="movie-genre-label">Genre</InputLabel>
              <Select
                labelId="movie-genre-label"
                label="Genre"
                value={draft.genre}
                onChange={(event) => updateDraft("genre", event.target.value)}
              >
                {GENRES.map((genre) => (
                  <MenuItem key={genre} value={genre}>
                    {genre}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Release date"
              type="date"
              value={draft.releaseDate}
              onChange={(event) =>
                updateDraft("releaseDate", event.target.value)
              }
              slotProps={{ inputLabel: { shrink: true } }}
              required
            />
            <TextField
              label="Duration (minutes)"
              type="number"
              value={draft.durationMinutes}
              onChange={(event) =>
                updateDraft("durationMinutes", event.target.value)
              }
              slotProps={{ htmlInput: { min: 1 } }}
              required
            />
            <TextField
              label="Tags"
              value={draft.tags}
              onChange={(event) => updateDraft("tags", event.target.value)}
              helperText="Separate tags with commas"
            />
            <TextField
              label="Description"
              value={draft.description}
              onChange={(event) =>
                updateDraft("description", event.target.value)
              }
              multiline
              minRows={3}
            />
            <TextField
              label="Poster URL"
              value={draft.posterUrl}
              onChange={(event) => updateDraft("posterUrl", event.target.value)}
            />
            <TextField
              label="Video URL"
              value={draft.videoUrl}
              onChange={(event) => updateDraft("videoUrl", event.target.value)}
            />
            <Button type="submit" variant="contained" disabled={saving}>
              {saving
                ? "Saving..."
                : editingMovie
                  ? "Update movie"
                  : "Create movie"}
            </Button>
          </Stack>
        </Box>
      </Drawer>

      <Snackbar
        open={slowDatabase}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        onClose={() => setSlowDatabase(false)}
      >
        <Alert
          severity="warning"
          variant="filled"
          onClose={() => setSlowDatabase(false)}
        >
          database taking too long to respond
        </Alert>
      </Snackbar>
    </Box>
  );
}
