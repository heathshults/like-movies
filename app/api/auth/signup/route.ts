import { NextRequest, NextResponse } from "next/server";
import { hasErrors, validateSignUp } from "@/app/ui/Signin/signinUtils";
import {
  clientIp,
  isJsonRequest,
  isSecureRequest,
  jsonError,
  readJsonObject,
  setSessionCookie,
} from "@/app/lib/auth/http";
import { hashPassword } from "@/app/lib/auth/password";
import { createRateLimiter } from "@/app/lib/auth/rate-limit";
import { safeReturnTo } from "@/app/lib/auth/return-to";
import { createSessionToken } from "@/app/lib/auth/session";
import { createUser, findUserByEmail, toAuthUser } from "@/app/lib/auth/users";
import { carryGuestState } from "@/app/lib/auth/guest";

const perAddress = createRateLimiter({ max: 10, windowMs: 60 * 60 * 1000 });

const text = (value: unknown) => (typeof value === "string" ? value : "");

export async function POST(request: NextRequest) {
  if (!isJsonRequest(request)) {
    return jsonError("Content-Type must be application/json.", 415);
  }
  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request.", 400);

  const values = {
    name: text(body.name),
    email: text(body.email),
    password: text(body.password),
    confirmPassword: text(body.confirmPassword),
  };
  const errors = validateSignUp(values);
  if (hasErrors(errors)) {
    return NextResponse.json(
      { error: Object.values(errors)[0], fields: errors },
      { status: 400 },
    );
  }

  const limit = perAddress.check(clientIp(request));
  if (!limit.allowed) {
    return jsonError("Too many attempts. Try again later.", 429, {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  try {
    if (await findUserByEmail(values.email)) {
      return jsonError("An account with that email already exists.", 409);
    }
    const record = await createUser({
      name: values.name,
      email: values.email,
      passwordHash: await hashPassword(values.password),
    });
    const user = toAuthUser(record);
    await carryGuestState(request, user.id);
    const response = NextResponse.json(
      { user, redirectTo: safeReturnTo(text(body.returnTo)) },
      { status: 201 },
    );
    return setSessionCookie(
      response,
      await createSessionToken(user),
      isSecureRequest(request),
    );
  } catch (error) {
    console.error("Sign-up failed", error);
    return jsonError("Something went wrong. Please try again.", 500);
  }
}
