import { NextRequest, NextResponse } from "next/server";
import {
  exchangeCodeForToken,
  fetchGithubProfile,
  getGithubConfig,
  githubCallbackUrl,
} from "@/app/lib/auth/github";
import {
  constantTimeEqual,
  isSecureRequest,
  publicOrigin,
  redirectTo,
  setSessionCookie,
} from "@/app/lib/auth/http";
import { safeReturnTo } from "@/app/lib/auth/return-to";
import {
  OAUTH_STATE_COOKIE,
  createSessionToken,
  oauthStateCookieOptions,
  verifyOAuthStateToken,
} from "@/app/lib/auth/session";
import {
  createUser,
  findUserByEmail,
  findUserByGithubId,
  toAuthUser,
} from "@/app/lib/auth/users";
import { carryGuestState } from "@/app/lib/auth/guest";
import {
  signinErrorUrl,
  type SigninErrorCode,
} from "@/app/ui/Signin/signinUtils";

/** Whatever happens, the state cookie is single-use. */
function clearState(response: NextResponse, secure: boolean) {
  response.cookies.set(OAUTH_STATE_COOKIE, "", {
    ...oauthStateCookieOptions(secure),
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const secure = isSecureRequest(request);
  const fail = (code: SigninErrorCode) =>
    clearState(redirectTo(request, signinErrorUrl(code)), secure);

  const params = request.nextUrl.searchParams;
  if (params.get("error")) return fail("github_denied");

  const stored = await verifyOAuthStateToken(
    request.cookies.get(OAUTH_STATE_COOKIE)?.value,
  );
  const code = params.get("code");
  const state = params.get("state");
  // A callback we didn't start (missing, expired or mismatched state) is refused outright.
  if (!stored || !code || !state || !constantTimeEqual(state, stored.state)) {
    return fail("github_failed");
  }

  const config = getGithubConfig();
  if (!config) return fail("github_unavailable");

  try {
    const accessToken = await exchangeCodeForToken(
      config,
      githubCallbackUrl(publicOrigin(request)),
      code,
    );
    const profile = await fetchGithubProfile(accessToken);

    let record = await findUserByGithubId(profile.id);
    if (!record) {
      // Accounts are linked by GitHub id only; an email match alone must not take over an account.
      if (profile.email && (await findUserByEmail(profile.email))) {
        return fail("github_email_in_use");
      }
      record = await createUser({
        name: profile.name,
        email:
          profile.email ??
          `${profile.id}+${profile.login}@users.noreply.github.com`,
        githubId: profile.id,
      });
    }

    const user = toAuthUser(record);
    await carryGuestState(request, user.id);
    const response = redirectTo(request, safeReturnTo(stored.returnTo));
    setSessionCookie(response, await createSessionToken(user), secure);
    return clearState(response, secure);
  } catch (error) {
    console.error("GitHub sign-in failed", error);
    return fail("github_failed");
  }
}
