"use client";

import Signin from "./Signin";
import type { SignInValues, SignUpValues } from "./signinUtils";

const FALLBACK_ERROR = "Something went wrong. Please try again.";

async function post(url: string, payload: object): Promise<string | undefined> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = (await response.json().catch(() => ({}))) as {
    error?: string;
    redirectTo?: string;
  };
  if (!response.ok) return body.error ?? FALLBACK_ERROR;
  // A full navigation, so the new cookie is picked up by every part of the app.
  window.location.assign(body.redirectTo ?? "/");
  return undefined;
}

/** Wires the sign-in layout to the auth API. */
export default function SigninContainer({
  returnTo,
  githubHref,
  initialError,
}: Readonly<{
  returnTo?: string;
  githubHref?: string;
  initialError?: string;
}>) {
  return (
    <Signin
      returnTo={returnTo}
      githubHref={githubHref}
      initialError={initialError}
      onSignIn={(values: SignInValues, target) =>
        post("/api/auth/signin", { ...values, returnTo: target })
      }
      onSignUp={(values: SignUpValues, target) =>
        post("/api/auth/signup", { ...values, returnTo: target })
      }
    />
  );
}
