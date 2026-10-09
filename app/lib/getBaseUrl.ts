// Builds the app's own absolute base URL for server-side calls to its API routes.
// Next.js sets `process.env.PORT` to the actual bound port (even after a port-fallback retry),
// so this stays correct instead of hardcoding a port that may already be taken.
export function getBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const port = process.env.PORT || 3000;
  return `http://localhost:${port}`;
}
