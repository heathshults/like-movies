import type { AuthUser } from "./session";

export type Access = "allow" | "unauthenticated" | "forbidden";
export type Requirement = "public" | "user" | "admin";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Guests can reach these pages and endpoints; everything not listed needs a signed-in user.
const PUBLIC_EXACT = new Set(["/", "/signin", "/ui/signin", "/favicon.ico"]);
const PUBLIC_ANY_METHOD = [
  "/api/auth",
  "/api/sessions",
  "/api/settings/public",
];
const PUBLIC_READ_ONLY = [
  "/docs",
  "/api/movies",
  "/api/users",
  "/api/posters",
  "/api/data",
  "/api/health",
];
const ADMIN_PREFIXES = ["/admin", "/api/admin"];

const matches = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

/** Decoded, lower-cased, duplicate slashes collapsed, so `/%41dmin//x` can't dodge a prefix. */
export function normalizePath(pathname: string): string {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    // Keep the raw path when it isn't valid percent-encoding.
  }
  path = path.toLowerCase().replace(/\/{2,}/g, "/");
  return path.length > 1 ? path.replace(/\/+$/, "") : path;
}

export function requirementFor(pathname: string, method: string): Requirement {
  const path = normalizePath(pathname);
  const readOnly = SAFE_METHODS.has(method.toUpperCase());

  if (ADMIN_PREFIXES.some((prefix) => matches(path, prefix))) return "admin";
  // Writing to the catalog is an admin action; reading it is public.
  if (matches(path, "/api/movies") && !readOnly) return "admin";

  if (PUBLIC_EXACT.has(path)) return "public";
  if (PUBLIC_ANY_METHOD.some((prefix) => matches(path, prefix)))
    return "public";
  if (readOnly && PUBLIC_READ_ONLY.some((prefix) => matches(path, prefix))) {
    return "public";
  }
  return "user";
}

export function checkAccess(
  pathname: string,
  method: string,
  user: AuthUser | undefined,
): Access {
  const needed = requirementFor(pathname, method);
  if (needed === "public") return "allow";
  if (!user) return "unauthenticated";
  return needed === "admin" && user.role !== "admin" ? "forbidden" : "allow";
}
