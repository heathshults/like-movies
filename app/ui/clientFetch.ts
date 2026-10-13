import { fetchWithTimeout } from "../lib/fetch-timeout";
import {
  DEFAULT_ADMIN_SETTINGS,
  fetchTimeoutMs,
  type AdminSettings,
} from "../lib/admin-settings-shared";

export type PublicSettings = Pick<
  AdminSettings,
  "sessionTtlMinutes" | "fetchTimeoutEnabled" | "fetchTimeoutSeconds"
>;

const CACHE_MS = 30_000;

let cached:
  | { expiresAt: number; settings: Promise<PublicSettings> }
  | undefined;

export function resetPublicSettingsCache() {
  cached = undefined;
}

/** Runtime settings for the browser, cached briefly so every fetch doesn't re-read them. */
export function getPublicSettings(): Promise<PublicSettings> {
  if (cached && cached.expiresAt > Date.now()) return cached.settings;

  const settings = fetch("/api/settings/public", { cache: "no-store" })
    .then(async (response) => {
      if (!response.ok) throw new Error(`Settings request ${response.status}`);
      return (await response.json()) as PublicSettings;
    })
    .catch((): PublicSettings => DEFAULT_ADMIN_SETTINGS);
  cached = { expiresAt: Date.now() + CACHE_MS, settings };
  return settings;
}

/** fetch() that honours the admin-configured request timeout. */
export async function fetchWithAdminTimeout(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  return fetchWithTimeout(
    input,
    init,
    fetchTimeoutMs(await getPublicSettings()),
  );
}
