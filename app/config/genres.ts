// Fixed genre list shared by the DB seed script, API routes, and UI so they never drift.
export const GENRES = [
  "Sci-Fi",
  "Drama",
  "Action",
  "Comedy",
  "Horror",
  "Romance",
  "Animation",
  "Thriller",
  "Fantasy",
  "Documentary",
] as const;

export type Genre = (typeof GENRES)[number];
