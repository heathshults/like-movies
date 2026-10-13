export interface ProfileStats {
  moviesWatched: number;
  minutesWatched: number;
}

export interface ProfileActivity {
  title: string;
  genre: string;
  /** ISO timestamp of the last time it was watched. */
  watchedAt: string;
  /** 0-100 */
  progressPercent: number;
}

export interface ProfileData {
  name: string;
  email?: string;
  bio?: string;
  location?: string;
  /** ISO date the account was created. */
  memberSince?: string;
  favoriteGenres?: string[];
  stats?: ProfileStats;
  recentActivity?: ProfileActivity[];
}

export function formatDuration(totalMinutes: number): string {
  const minutes = Number.isFinite(totalMinutes)
    ? Math.max(0, Math.round(totalMinutes))
    : 0;
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

const MS_PER_DAY = 86_400_000;

/** "Today", "Yesterday", "3 days ago", or a short date for anything older. */
export function formatRelativeDay(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const startOfDay = (value: Date) =>
    Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  const days = Math.round((startOfDay(now) - startOfDay(date)) / MS_PER_DAY);

  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days > 1 && days < 7) return `${days} days ago`;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function clampPercent(value: number): number {
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
}
