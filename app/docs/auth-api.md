# Authentication API Documentation

Sign-in with email and password, plus roles that decide which pages and APIs a visitor can use. Everything is enforced by [`proxy.ts`](../../proxy.ts), which runs before every page and API request.

## Visitors and roles

| Visitor               | Can use                                                                                       |
| --------------------- | --------------------------------------------------------------------------------------------- |
| Guest (not signed in) | Home, docs, the movie catalog (read), session and settings-for-browser APIs, the sign-in page |
| Standard user         | Everything a guest can, plus Account and Profile                                              |
| Admin                 | Everything, including `/admin/**`, `/api/admin/**` and writes to `/api/movies/**`             |

The rules live in [`policy.ts`](../lib/auth/policy.ts) (`requirementFor`, `checkAccess`). Anything not listed as public needs a signed-in user, so a new route is protected until someone decides to open it up. Paths are decoded, lower-cased and de-duplicated before they are matched, so `/%61dmin` or `//Admin` can't slip past.

Roles are stored on the user document (`role: "standard" | "admin"`; missing means standard). Nobody can promote themselves: admins come from the seed or the database.

## What happens to a request

- Allowed: it goes through.
- A guest asking for a protected **page** is redirected to `/signin?returnTo=<page and query>`.
- A guest asking for a protected **API** gets `401 { error }`.
- A signed-in user without the role gets `403` (JSON for APIs, plain text for pages).

## Session cookie

A successful sign-in sets `session`: a signed JWT (HS256, via `jose`) holding the user id, name and role, valid for 8 hours. The cookie is `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` when the request is HTTPS (directly or through a proxy sending `X-Forwarded-Proto: https`).

- `AUTH_SECRET` (at least 32 characters) signs the token. Generate one with `openssl rand -base64 48`. Without it nobody can sign in and every protected path treats you as a guest (an error is logged once).
- The role is read from the token, so a role change applies after the next sign-in. Signing out clears the cookie but doesn't revoke a copy of the token that was already stolen; it expires on its own.

## Endpoints

All four are public, and the two `POST`s that take credentials require `Content-Type: application/json` (a cross-site form can't send that, which keeps them out of reach of CSRF).

### `POST /api/auth/signin`

Body `{ email, password, returnTo? }`. Returns `{ user: { id, name, role }, redirectTo }` and sets the cookie. `redirectTo` is `returnTo` only when it is a same-origin path ([`safeReturnTo`](../lib/auth/return-to.ts)); otherwise `/`.

- `401 Invalid email or password.` for an unknown account, a wrong password, an account with no password (such as a GitHub-only one) or a password over 128 characters. All take the same time: an unknown email is checked against a throwaway hash.
- `429` with `Retry-After` after 5 attempts per account and address, or 30 per address, in 15 minutes. A successful sign-in clears the per-account count. The limiter is in memory, so it resets when the server restarts.

### `POST /api/auth/signup`

Body `{ name, email, password, confirmPassword, returnTo? }`, validated with the same rules as the form ([`signinUtils.ts`](../ui/Signin/signinUtils.ts): password 8-128 characters). Creates a **standard** user and signs them in (`201`, same response as sign-in).

- `400 { error, fields }` for invalid input, `409` if the email already has an account, `429` after 10 sign-ups an hour from one address.

### `POST /api/auth/signout`

Clears the cookie.

### `GET /api/auth/me`

`{ user }`, or `{ user: null }` for a guest. Never cached.

## Navigation and guest state

The navigation bar asks `/api/auth/me` once on load ([`AuthContext`](../ui/AuthContext.tsx)). Guests see a **Sign in** button; signed-in users see an avatar menu with Profile, My account and **Sign out**. The Movies and Admin links appear only for admins. Signing in sends the visitor back to the page they were on (`returnTo`), or home if they opened `/signin` directly; signing out stays on public pages and goes home from pages that need a login.

A guest's session (playback position, Wi-Fi state) belongs to the `guestSessionId` cookie. When someone signs in, signs up or returns from GitHub, [`carryGuestState`](../lib/auth/guest.ts) copies that state into their own session (creating it if needed), so they pick up where they left off. It is best-effort: a failure is logged and never blocks the sign-in.

## Sign in with GitHub

A standard OAuth authorization-code flow ([`github.ts`](../lib/auth/github.ts)). The sign-in page's "Continue with GitHub" button is enabled only when `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` are set.

1. `GET /api/auth/github?returnTo=<path>` makes a random `state`, stores it with the (sanitized) page to return to in a signed, `HttpOnly`, 10-minute `oauth_state` cookie scoped to `/api/auth/github`, and redirects to GitHub asking for the `read:user user:email` scopes.
2. GitHub sends the browser to `GET /api/auth/github/callback?code&state`. The callback is refused (`/signin?error=github_failed`) unless the cookie is present, valid and unexpired, and its `state` matches the one in the URL (constant-time compare). The cookie is cleared on every outcome, so a state is used once.
3. The server exchanges the code for a token (secret never reaches the browser), reads the profile and the **verified primary email**, then:
   - finds the account by **GitHub id**: signs it in, whatever its role;
   - or, if there is none, creates a **standard** account (`githubId`, no password; the email, or `<id>+<login>@users.noreply.github.com` when GitHub has no verified one);
   - or, if that email already belongs to a different account, refuses with `github_email_in_use`. Accounts are never linked by email alone, because that would let anyone who controls a matching GitHub email take the account over.
4. It sets the session cookie and redirects to the remembered page (`/` if none).

Failures redirect to `/signin?error=<code>` and the page shows a message: `github_unavailable`, `github_denied` (cancelled), `github_failed`, `github_email_in_use`. Nothing about the cause is shown; it is logged on the server.

Setup: register an OAuth app at GitHub with the callback `https://<your host>/api/auth/github/callback`. GitHub only accepts that registered URL, so if the browser may reach the app on other hosts or ports, set `AUTH_URL` (for example `https://localhost`) to pin the origin; otherwise it is taken from the request (`X-Forwarded-Host` / `X-Forwarded-Proto` behind nginx).

GitHub accounts have no password, so password sign-in refuses them. Admin rights are never granted through GitHub; set `role` on the user document.

## Passwords

Hashed with scrypt (N=32768, r=8, p=1, random 16-byte salt) and stored as `scrypt$N$r$p$salt$key`; compared in constant time ([`password.ts`](../lib/auth/password.ts)). Unicode is normalized (NFKC) first. The hash never leaves the server: API responses carry only `{ id, name, role }`.

## Users

Accounts live in the Cosmos `users` container only, like sessions ([`users.ts`](../lib/auth/users.ts)). Email is stored lower-cased and looked up with a cross-partition query. There is no unique-email constraint, so two simultaneous sign-ups with one email could both succeed.

## Seeded accounts

`pnpm seed` creates an admin and a standard account if they don't exist, with passwords from the environment ([`seed-auth-users.ts`](../lib/seed-auth-users.ts)):

| Variable              | Default             |                         |
| --------------------- | ------------------- | ----------------------- |
| `SEED_ADMIN_EMAIL`    | `admin@example.com` |                         |
| `SEED_ADMIN_PASSWORD` | none                | required, 8+ characters |
| `SEED_USER_EMAIL`     | `user@example.com`  |                         |
| `SEED_USER_PASSWORD`  | none                | required, 8+ characters |

An account whose password is missing is skipped with a warning. Existing accounts are not changed, so changing the variable later doesn't change the stored password.
