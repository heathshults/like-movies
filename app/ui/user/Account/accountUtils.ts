export interface AccountData {
  name: string;
  email: string;
  phone?: string;
  /** ISO date the account was created. */
  memberSince?: string;
  favoriteGenres: string[];
  isGuest?: boolean;
}

export interface AccountFormValues {
  name: string;
  email: string;
  phone: string;
  favoriteGenres: string[];
  notifications: {
    newReleases: boolean;
    sessionReminders: boolean;
    offers: boolean;
  };
}

export function toFormValues(data: AccountData): AccountFormValues {
  return {
    name: data.name,
    email: data.email,
    phone: data.phone ?? "",
    favoriteGenres: data.favoriteGenres,
    notifications: { newReleases: true, sessionReminders: true, offers: false },
  };
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

/** "October 2026", or "" when the date is missing or invalid. */
export function formatMemberSince(iso: string | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      });
}

export function toggleItem(items: string[], item: string): string[] {
  return items.includes(item)
    ? items.filter((existing) => existing !== item)
    : [...items, item];
}
