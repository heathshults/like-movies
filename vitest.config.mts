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
        "app/lib/admin-settings.ts",
        "app/lib/admin-settings-shared.ts",
        "app/lib/fetch-timeout.ts",
        "app/ui/clientFetch.ts",
        "app/ui/createAutosave.ts",
        "app/ui/user/Account/accountUtils.ts",
        "app/ui/user/Profile/profileUtils.ts",
        "app/lib/auth/return-to.ts",
        "app/ui/Signin/signinUtils.ts",
        "app/ui/guestSession.ts",
        "app/services/sessionState.svc.ts",
        "app/api/settings/public/route.ts",
        "app/api/admin/settings/route.ts",
        "app/api/sessions/[[]deploymentId]/[[]id]/route.ts",
      ],
    },
  },
});
