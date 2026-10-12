export interface DocEntry {
  slug: string;
  title: string;
}

export const DOCS: DocEntry[] = [
  { slug: "data-context", title: "Data Context" },
  { slug: "cache-service", title: "Cache Service" },
  { slug: "movie-catalog-client-service", title: "Movie Catalog Client" },
  { slug: "recommendation-service", title: "Recommendation Service" },
  { slug: "session-state-service", title: "Session State Service" },
  { slug: "sessions-api", title: "Sessions API" },
  { slug: "movies-api", title: "Movies API" },
  { slug: "movies-page-state", title: "Movies Page State" },
  { slug: "admin-settings-api", title: "Admin Settings API" },
  { slug: "auth-api", title: "Authentication API" },
];
