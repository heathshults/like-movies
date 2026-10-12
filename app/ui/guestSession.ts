export const GUEST_COOKIE = "guestSessionId";

const GUEST_ID_PATTERN = /^guest_[A-Za-z0-9-]{8,64}$/;

function readGuestCookie(): string | undefined {
  const entry = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${GUEST_COOKIE}=`));
  const value = entry?.slice(GUEST_COOKIE.length + 1);
  return value && GUEST_ID_PATTERN.test(value) ? value : undefined;
}

/** Returns the visitor's guest id, creating it (and its cookie) on first visit. */
export function getOrCreateGuestId(maxAgeSeconds: number): string {
  const existing = readGuestCookie();
  if (existing) return existing;

  const id = `guest_${crypto.randomUUID()}`;
  const secure = globalThis.location?.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${GUEST_COOKIE}=${id}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${secure}`;
  return id;
}
