import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  sessionCookieOptions,
  verifySessionToken,
  type AuthUser,
} from "./session";

export function isJsonRequest(request: Request): boolean {
  return (request.headers.get("content-type") ?? "")
    .toLowerCase()
    .startsWith("application/json");
}

export function clientIp(request: Request): string {
  // The proxy sets x-real-ip itself; the first x-forwarded-for entry is whatever the client sent.
  const forwarded = request.headers.get("x-forwarded-for");
  return (
    request.headers.get("x-real-ip") ||
    forwarded?.split(",").at(-1)?.trim() ||
    "unknown"
  );
}

export function isSecureRequest(request: Request): boolean {
  return (
    request.headers.get("x-forwarded-proto") === "https" ||
    new URL(request.url).protocol === "https:"
  );
}

const SAFE_HOST = /^[A-Za-z0-9.\-]+(:\d{1,5})?$/;

/**
 * The scheme and host the browser used, as forwarded by a reverse proxy.
 * A host that doesn't look like a hostname is ignored.
 */
export function publicOrigin(request: Request): string {
  const own = new URL(request.url);
  const first = (name: string) =>
    request.headers.get(name)?.split(",")[0].trim();
  const forwardedHost = first("x-forwarded-host") || first("host");
  const host =
    forwardedHost && SAFE_HOST.test(forwardedHost) ? forwardedHost : own.host;
  const proto =
    first("x-forwarded-proto") === "https"
      ? "https"
      : own.protocol.replace(":", "");
  return `${proto}://${host}`;
}

/** Redirect to a path on the host the browser used (Next needs an absolute URL). */
export function redirectTo(request: Request, path: string) {
  const response = NextResponse.redirect(new URL(path, publicOrigin(request)));
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export function constantTimeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function jsonError(
  message: string,
  status: number,
  headers?: Record<string, string>,
) {
  return NextResponse.json({ error: message }, { status, headers });
}

export async function readJsonObject(
  request: Request,
): Promise<Record<string, unknown> | undefined> {
  try {
    const value: unknown = await request.json();
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

export function setSessionCookie(
  response: NextResponse,
  token: string,
  secure: boolean,
) {
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(secure));
  return response;
}

export function clearSessionCookie(response: NextResponse, secure: boolean) {
  response.cookies.set(SESSION_COOKIE, "", {
    ...sessionCookieOptions(secure),
    maxAge: 0,
  });
  return response;
}

export function getRequestUser(request: {
  cookies: { get(name: string): { value: string } | undefined };
}): Promise<AuthUser | undefined> {
  return verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
}
