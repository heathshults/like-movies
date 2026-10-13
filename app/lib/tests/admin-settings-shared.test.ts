import { describe, expect, it } from "vitest";

import {
  ADMIN_SETTINGS_LIMITS,
  DEFAULT_ADMIN_SETTINGS,
  UPLINK_PROVIDER_IDS,
  fetchTimeoutMs,
  isValidAdminSettings,
} from "../admin-settings-shared";

describe("isValidAdminSettings", () => {
  it("accepts the defaults and the range limits", () => {
    expect(isValidAdminSettings(DEFAULT_ADMIN_SETTINGS)).toBe(true);
    expect(
      isValidAdminSettings({
        sessionTtlMinutes: ADMIN_SETTINGS_LIMITS.sessionTtlMinutes.max,
        cacheTtlHours: ADMIN_SETTINGS_LIMITS.cacheTtlHours.min,
        fetchTimeoutEnabled: true,
        fetchTimeoutSeconds: ADMIN_SETTINGS_LIMITS.fetchTimeoutSeconds.max,
        uplinkProvider: "verizon",
        bandwidthCapMb: ADMIN_SETTINGS_LIMITS.bandwidthCapMb.min,
        backgroundSyncEnabled: false,
        autoBackupEnabled: false,
        rateLimitingEnabled: false,
      }),
    ).toBe(true);
  });

  it.each(UPLINK_PROVIDER_IDS)("accepts the %s provider", (uplinkProvider) => {
    expect(
      isValidAdminSettings({ ...DEFAULT_ADMIN_SETTINGS, uplinkProvider }),
    ).toBe(true);
  });

  it.each([
    ["unknown provider", { ...DEFAULT_ADMIN_SETTINGS, uplinkProvider: "x" }],
    ["bandwidth too low", { ...DEFAULT_ADMIN_SETTINGS, bandwidthCapMb: 49 }],
    ["bandwidth too high", { ...DEFAULT_ADMIN_SETTINGS, bandwidthCapMb: 1001 }],
    [
      "string background sync flag",
      { ...DEFAULT_ADMIN_SETTINGS, backgroundSyncEnabled: "on" },
    ],
    ["string backup flag", { ...DEFAULT_ADMIN_SETTINGS, autoBackupEnabled: 1 }],
    [
      "string rate limiter flag",
      { ...DEFAULT_ADMIN_SETTINGS, rateLimitingEnabled: null },
    ],
    ["a string", "settings"],
    [
      "session ttl too low",
      { ...DEFAULT_ADMIN_SETTINGS, sessionTtlMinutes: 14 },
    ],
    [
      "session ttl too high",
      { ...DEFAULT_ADMIN_SETTINGS, sessionTtlMinutes: 481 },
    ],
    ["fractional cache ttl", { ...DEFAULT_ADMIN_SETTINGS, cacheTtlHours: 1.5 }],
    ["cache ttl too high", { ...DEFAULT_ADMIN_SETTINGS, cacheTtlHours: 73 }],
    [
      "string timeout flag",
      { ...DEFAULT_ADMIN_SETTINGS, fetchTimeoutEnabled: "yes" },
    ],
    ["timeout too low", { ...DEFAULT_ADMIN_SETTINGS, fetchTimeoutSeconds: 0 }],
    [
      "timeout too high",
      { ...DEFAULT_ADMIN_SETTINGS, fetchTimeoutSeconds: 61 },
    ],
    ["missing timeout fields", { sessionTtlMinutes: 120, cacheTtlHours: 24 }],
    ["null", null],
  ])("rejects %s", (_name, value) => {
    expect(isValidAdminSettings(value)).toBe(false);
  });
});

describe("fetchTimeoutMs", () => {
  it("converts seconds to milliseconds only when enabled", () => {
    expect(
      fetchTimeoutMs({ fetchTimeoutEnabled: true, fetchTimeoutSeconds: 3 }),
    ).toBe(3000);
    expect(
      fetchTimeoutMs({ fetchTimeoutEnabled: false, fetchTimeoutSeconds: 3 }),
    ).toBeUndefined();
  });
});
