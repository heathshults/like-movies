import type { AuthUser } from "../lib/auth/session";

/** The signed-in user, or null for a guest (and for anything that goes wrong asking). */
export async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    const response = await fetch("/api/auth/me", { cache: "no-store" });
    if (!response.ok) return null;
    const { user } = (await response.json()) as { user?: AuthUser | null };
    return user ?? null;
  } catch {
    return null;
  }
}

export async function requestSignOut(): Promise<boolean> {
  try {
    return (await fetch("/api/auth/signout", { method: "POST" })).ok;
  } catch {
    return false;
  }
}
