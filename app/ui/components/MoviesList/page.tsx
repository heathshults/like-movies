import * as React from "react";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import MoviesList from "./MoviesList";

function MoviesListFallback() {
  return (
    <Box sx={{ px: { xs: 2, md: 4 }, py: 3 }}>
      {Array.from({ length: 3 }, (_, rowIndex) => (
        <Box key={`movie-row-skeleton-${rowIndex}`} sx={{ mb: 4 }}>
          <Skeleton variant="text" width={120} height={32} sx={{ mb: 1.5 }} />
          <Box sx={{ display: "flex", gap: 2, overflow: "hidden" }}>
            {Array.from({ length: 5 }, (_, cardIndex) => (
              <Skeleton
                key={`movie-card-skeleton-${rowIndex}-${cardIndex}`}
                variant="rounded"
                animation="wave"
                sx={{
                  flex: "0 0 225px",
                  width: 225,
                  height: 400,
                  borderRadius: 1.5,
                }}
              />
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

export default function MoviesListPage() {
  return (
    <React.Suspense fallback={<MoviesListFallback />}>
      <MoviesList />
    </React.Suspense>
  );
}
