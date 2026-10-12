import { fetchWithTimeout } from "../fetch-timeout";

const AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
const TOKEN_URL = "https://github.com/login/oauth/access_token";
const API_URL = "https://api.github.com";
const TIMEOUT_MS = 10_000;

export interface GithubConfig {
  clientId: string;
  clientSecret: string;
}

export interface GithubProfile {
  id: string;
  login: string;
  name: string;
  /** The primary email, only when GitHub has verified it. */
  email?: string;
}

type Env = Record<string, string | undefined>;

/** Undefined when GitHub sign-in isn't configured. */
export function getGithubConfig(
  env: Env = process.env,
): GithubConfig | undefined {
  const clientId = env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = env.GITHUB_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : undefined;
}

/** Link for the "Continue with GitHub" button. */
export function githubStartUrl(returnTo: string): string {
  return returnTo === "/"
    ? "/api/auth/github"
    : `/api/auth/github?returnTo=${encodeURIComponent(returnTo)}`;
}

/**
 * GitHub only accepts the callback URL registered on the OAuth app, so `AUTH_URL`
 * can pin the origin; otherwise it is the one the browser used.
 */
export function githubCallbackUrl(
  origin: string,
  env: Env = process.env,
): string {
  const base = env.AUTH_URL?.trim().replace(/\/+$/, "") || origin;
  return `${base}/api/auth/github/callback`;
}

export function buildAuthorizeUrl(
  config: GithubConfig,
  redirectUri: string,
  state: string,
): string {
  const url = new URL(AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri,
    scope: "read:user user:email",
    state,
    allow_signup: "true",
  }).toString();
  return url.toString();
}

export async function exchangeCodeForToken(
  config: GithubConfig,
  redirectUri: string,
  code: string,
): Promise<string> {
  const response = await fetchWithTimeout(
    TOKEN_URL,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    },
    TIMEOUT_MS,
  );
  if (!response.ok)
    throw new Error(`GitHub token request failed (${response.status})`);

  // GitHub answers 200 with an `error` field for a bad or reused code.
  const body = (await response.json()) as {
    access_token?: unknown;
    error?: unknown;
  };
  if (typeof body.access_token !== "string" || !body.access_token) {
    throw new Error(
      `GitHub did not return a token (${String(body.error ?? "unknown")})`,
    );
  }
  return body.access_token;
}

async function githubGet(path: string, accessToken: string): Promise<Response> {
  return fetchWithTimeout(
    `${API_URL}${path}`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${accessToken}`,
        "User-Agent": "like-movies",
      },
    },
    TIMEOUT_MS,
  );
}

export async function fetchGithubProfile(
  accessToken: string,
): Promise<GithubProfile> {
  const userResponse = await githubGet("/user", accessToken);
  if (!userResponse.ok)
    throw new Error(`GitHub profile request failed (${userResponse.status})`);
  const user = (await userResponse.json()) as {
    id?: unknown;
    login?: unknown;
    name?: unknown;
  };
  if (
    typeof user.id !== "number" ||
    typeof user.login !== "string" ||
    !user.login
  ) {
    throw new Error("GitHub returned an unexpected profile");
  }

  return {
    id: String(user.id),
    login: user.login,
    name:
      typeof user.name === "string" && user.name.trim()
        ? user.name.trim()
        : user.login,
    email: await fetchVerifiedPrimaryEmail(accessToken),
  };
}

async function fetchVerifiedPrimaryEmail(
  accessToken: string,
): Promise<string | undefined> {
  const response = await githubGet("/user/emails", accessToken);
  if (!response.ok) return undefined;

  const emails = (await response.json()) as unknown;
  if (!Array.isArray(emails)) return undefined;
  const primary = emails.find(
    (entry: { primary?: unknown; verified?: unknown; email?: unknown }) =>
      entry?.primary === true &&
      entry.verified === true &&
      typeof entry.email === "string",
  );
  return primary?.email;
}
