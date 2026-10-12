import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": import.meta.dirname },
  },
  test: {
    environment: "node",
    include: ["app/**/tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: [
        "app/lib/movie-seed-mapper.ts",
        "app/lib/store-health.ts",
        "app/lib/seed-runner.ts",
        "app/lib/db-clients.ts",
        "app/lib/dual-db-helper.ts",
        "app/api/health/data-stores/route.ts",
        "app/ui/components/MoviesList/row-scroll.ts",
        "app/admin/movies/moviesReducer.ts",
        "app/services/movieCatalogClient.svc.ts",
        "app/lib/performance-reporter.ts",
        "app/lib/poster.ts",
      ],
    },
  },
});
