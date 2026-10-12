/** Seeded movies without a TMDB poster point at local SVGs under this path. */
export const PLACEHOLDER_POSTER_PREFIX = "/img/posters/";

export const isPlaceholderPoster = (posterUrl: string | undefined) =>
  !!posterUrl?.startsWith(PLACEHOLDER_POSTER_PREFIX);
