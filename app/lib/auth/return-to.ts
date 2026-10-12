export const DEFAULT_RETURN_TO = "/";

const MAX_LENGTH = 2048;
const PLACEHOLDER_ORIGIN = "http://return-to.invalid";
// Never send someone back to the sign-in page (a loop) or to a raw API route.
const BLOCKED_PREFIXES = ["/signin", "/ui/Signin", "/api"];

/**
 * Returns `raw` only when it is a same-origin path (plus query) that is safe to
 * redirect to after signing in; otherwise `fallback`. Blocks absolute and
 * protocol-relative URLs, backslashes and control characters.
 */
export function safeReturnTo(
  raw: string | string[] | null | undefined,
  fallback: string = DEFAULT_RETURN_TO,
): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || value.length > MAX_LENGTH) return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  if (value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) {
    return fallback;
  }

  // Starting with a single "/" and no backslash, the origin can only be the placeholder.
  const url = new URL(value, PLACEHOLDER_ORIGIN);
  // The parser has resolved "." / ".." segments, so check the normalized path.
  const { pathname } = url;
  if (
    BLOCKED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  ) {
    return fallback;
  }
  return pathname + url.search;
}

/** `/signin`, with `?returnTo=` only when there is somewhere other than home to return to. */
export function buildSigninUrl(returnTo?: string): string {
  const target = safeReturnTo(returnTo);
  return target === DEFAULT_RETURN_TO
    ? "/signin"
    : `/signin?returnTo=${encodeURIComponent(target)}`;
}
