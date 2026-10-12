export const UPLINK_PROVIDER_IDS = [
  "viasat",
  "gogo",
  "starlink",
  "att",
  "verizon",
] as const;

export type UplinkProviderId = (typeof UPLINK_PROVIDER_IDS)[number];

export interface AdminSettings {
  sessionTtlMinutes: number;
  cacheTtlHours: number;
  fetchTimeoutEnabled: boolean;
  fetchTimeoutSeconds: number;
  uplinkProvider: UplinkProviderId;
  bandwidthCapMb: number;
  backgroundSyncEnabled: boolean;
  autoBackupEnabled: boolean;
  rateLimitingEnabled: boolean;
}

export const DEFAULT_ADMIN_SETTINGS: AdminSettings = {
  sessionTtlMinutes: 120,
  cacheTtlHours: 24,
  fetchTimeoutEnabled: false,
  fetchTimeoutSeconds: 10,
  uplinkProvider: "viasat",
  bandwidthCapMb: 250,
  backgroundSyncEnabled: true,
  autoBackupEnabled: true,
  rateLimitingEnabled: true,
};

export const ADMIN_SETTINGS_LIMITS = {
  sessionTtlMinutes: { min: 15, max: 480 },
  cacheTtlHours: { min: 1, max: 72 },
  fetchTimeoutSeconds: { min: 1, max: 60 },
  bandwidthCapMb: { min: 50, max: 1000 },
} as const;

function isIntegerInRange(value: unknown, min: number, max: number) {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}

export function isValidAdminSettings(value: unknown): value is AdminSettings {
  if (!value || typeof value !== "object") return false;
  const settings = value as Partial<AdminSettings>;
  const {
    sessionTtlMinutes,
    cacheTtlHours,
    fetchTimeoutSeconds,
    bandwidthCapMb,
  } = ADMIN_SETTINGS_LIMITS;
  return (
    isIntegerInRange(
      settings.sessionTtlMinutes,
      sessionTtlMinutes.min,
      sessionTtlMinutes.max,
    ) &&
    isIntegerInRange(
      settings.cacheTtlHours,
      cacheTtlHours.min,
      cacheTtlHours.max,
    ) &&
    typeof settings.fetchTimeoutEnabled === "boolean" &&
    isIntegerInRange(
      settings.fetchTimeoutSeconds,
      fetchTimeoutSeconds.min,
      fetchTimeoutSeconds.max,
    ) &&
    UPLINK_PROVIDER_IDS.includes(settings.uplinkProvider as UplinkProviderId) &&
    isIntegerInRange(
      settings.bandwidthCapMb,
      bandwidthCapMb.min,
      bandwidthCapMb.max,
    ) &&
    typeof settings.backgroundSyncEnabled === "boolean" &&
    typeof settings.autoBackupEnabled === "boolean" &&
    typeof settings.rateLimitingEnabled === "boolean"
  );
}

/** Milliseconds to abort a fetch after, or undefined when timeouts are off. */
export function fetchTimeoutMs(
  settings: Pick<AdminSettings, "fetchTimeoutEnabled" | "fetchTimeoutSeconds">,
): number | undefined {
  return settings.fetchTimeoutEnabled
    ? settings.fetchTimeoutSeconds * 1000
    : undefined;
}
