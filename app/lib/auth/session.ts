import { SignJWT, jwtVerify } from "jose";

export type Role = "standard" | "admin";

export interface AuthUser {
  id: string;
  name: string;
  role: Role;
}

export const SESSION_COOKIE = "session";
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

const ISSUER = "like-movies";
const AUDIENCE = "like-movies-web";
const MIN_SECRET_LENGTH = 32;

let warnedAboutSecret = false;

function getKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `AUTH_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters.`,
    );
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(user: AuthUser): Promise<string> {
  return new SignJWT({ name: user.name, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getKey());
}

/** Returns the signed-in user, or undefined for a missing, invalid or expired token. */
export async function verifySessionToken(
  token: string | undefined,
): Promise<AuthUser | undefined> {
  if (!token) return undefined;
  try {
    const { payload } = await jwtVerify(token, getKey(), {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: ["HS256"],
    });
    const { sub, name, role } = payload;
    if (
      typeof sub !== "string" ||
      typeof name !== "string" ||
      (role !== "standard" && role !== "admin")
    ) {
      return undefined;
    }
    return { id: sub, name, role };
  } catch (error) {
    // Fail closed, but say so once if the cause is configuration rather than a bad token.
    if (
      !warnedAboutSecret &&
      (error as Error).message.startsWith("AUTH_SECRET")
    ) {
      warnedAboutSecret = true;
      console.error((error as Error).message);
    }
    return undefined;
  }
}

export function sessionCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}
