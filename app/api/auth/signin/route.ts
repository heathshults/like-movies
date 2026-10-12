import { NextRequest, NextResponse } from "next/server";
import { PASSWORD_MAX_LENGTH } from "@/app/ui/Signin/signinUtils";
import {
  clientIp,
  isJsonRequest,
  isSecureRequest,
  jsonError,
  readJsonObject,
  setSessionCookie,
} from "@/app/lib/auth/http";
import { createRateLimiter } from "@/app/lib/auth/rate-limit";
import { safeReturnTo } from "@/app/lib/auth/return-to";
import { createSessionToken } from "@/app/lib/auth/session";
import { verifyPasswordOrDummy } from "@/app/lib/auth/password";
import {
  findUserByEmail,
  normalizeEmail,
  toAuthUser,
} from "@/app/lib/auth/users";
import { carryGuestState } from "@/app/lib/auth/guest";

const WINDOW_MS = 15 * 60 * 1000;
// One limiter per account being guessed, one per source spraying many accounts.
const perAccount = createRateLimiter({ max: 5, windowMs: WINDOW_MS });
const perAddress = createRateLimiter({ max: 30, windowMs: WINDOW_MS });

const INVALID = "Invalid email or password.";

export async function POST(request: NextRequest) {
  // A cross-site form can't send JSON, which keeps this endpoint out of reach of CSRF.
  if (!isJsonRequest(request)) {
    return jsonError("Content-Type must be application/json.", 415);
  }
  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request.", 400);

  const { email, password, returnTo } = body;
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password
  ) {
    return jsonError("Enter your email and password.", 400);
  }

  const ip = clientIp(request);
  const accountKey = `${ip}|${normalizeEmail(email)}`;
  const limits = [perAddress.check(ip), perAccount.check(accountKey)];
  const blocked = limits.find((limit) => !limit.allowed);
  if (blocked) {
    return jsonError("Too many attempts. Try again later.", 429, {
      "Retry-After": String(blocked.retryAfterSeconds),
    });
  }

  try {
    const record = await findUserByEmail(email);
    const valid =
      password.length <= PASSWORD_MAX_LENGTH &&
      (await verifyPasswordOrDummy(password, record?.passwordHash));
    if (!record || !valid) return jsonError(INVALID, 401);

    perAccount.reset(accountKey);
    const user = toAuthUser(record);
    await carryGuestState(request, user.id);
    const response = NextResponse.json({
      user,
      redirectTo: safeReturnTo(
        typeof returnTo === "string" ? returnTo : undefined,
      ),
    });
    return setSessionCookie(
      response,
      await createSessionToken(user),
      isSecureRequest(request),
    );
  } catch (error) {
    console.error("Sign-in failed", error);
    return jsonError("Something went wrong. Please try again.", 500);
  }
}
