import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  buildAuthorizeUrl,
  getGithubConfig,
  githubCallbackUrl,
} from "@/app/lib/auth/github";
import { isSecureRequest, publicOrigin, redirectTo } from "@/app/lib/auth/http";
import { safeReturnTo } from "@/app/lib/auth/return-to";
import {
  OAUTH_STATE_COOKIE,
  createOAuthStateToken,
  oauthStateCookieOptions,
} from "@/app/lib/auth/session";
import { signinErrorUrl } from "@/app/ui/Signin/signinUtils";

/** Starts GitHub sign-in: remembers a random state and the page to return to, then hands off to GitHub. */
export async function GET(request: NextRequest) {
  const config = getGithubConfig();
  if (!config) return redirectTo(request, signinErrorUrl("github_unavailable"));

  try {
    const returnTo = safeReturnTo(request.nextUrl.searchParams.get("returnTo"));
    const state = randomBytes(32).toString("base64url");
    const response = NextResponse.redirect(
      buildAuthorizeUrl(
        config,
        githubCallbackUrl(publicOrigin(request)),
        state,
      ),
    );
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set(
      OAUTH_STATE_COOKIE,
      await createOAuthStateToken(state, returnTo),
      oauthStateCookieOptions(isSecureRequest(request)),
    );
    return response;
  } catch (error) {
    console.error("GitHub sign-in could not start", error);
    return redirectTo(request, signinErrorUrl("github_failed"));
  }
}
