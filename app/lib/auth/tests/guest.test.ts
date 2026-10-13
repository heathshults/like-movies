import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const helper = vi.hoisted(() => ({
  getSession: vi.fn(),
  createSession: vi.fn(),
  updatePlaybackTimestamp: vi.fn(),
  updateWifiStatus: vi.fn(),
}));
vi.mock("../../dual-db-helper", () => helper);

import { carryGuestState } from "../guest";

const GUEST = "guest_123e4567-e89b-12d3-a456-426614174000";
const withCookie = (value?: string) => ({
  cookies: {
    get: (name: string) =>
      name === "guestSessionId" && value !== undefined ? { value } : undefined,
  },
});

const playback = (updatedAt: string) => ({
  movieId: "movie_9",
  lastPositionSeconds: 1234,
  updatedAt,
});
const session = (extra: object = {}) => ({
  id: "x",
  deploymentId: "fleet_bus_8821",
  macAddress: "m",
  wifiStatus: "authenticated",
  dataUsedBytes: 0,
  allocatedTimeSeconds: 7200,
  ttl: 7200,
  ...extra,
});

beforeEach(() => {
  Object.values(helper).forEach((fn) => fn.mockReset());
  helper.createSession.mockResolvedValue({ session: session(), created: true });
  vi.stubEnv("COSMOS_DATABASE", "Db");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("carryGuestState", () => {
  it.each([
    ["no guest cookie", undefined],
    ["a cookie that isn't a guest id", "user_001"],
    ["a malformed guest id", "guest_"],
  ])("does nothing with %s", async (_name, cookie) => {
    await carryGuestState(withCookie(cookie), "user_1");
    expect(helper.getSession).not.toHaveBeenCalled();
  });

  it("does nothing when the guest has no session", async () => {
    helper.getSession.mockResolvedValue(undefined);
    await carryGuestState(withCookie(GUEST), "user_1");

    expect(helper.getSession).toHaveBeenCalledWith(GUEST, "fleet_bus_8821", {
      store: "cosmos",
      database: "Db",
      collection: "userSessions",
    });
    expect(helper.createSession).not.toHaveBeenCalled();
  });

  it("moves the guest's playback to a user who has none, and creates their session first", async () => {
    helper.getSession.mockResolvedValue(
      session({ currentPlayback: playback("2026-10-12T10:00:00Z") }),
    );
    await carryGuestState(withCookie(GUEST), "user_1");

    expect(helper.createSession).toHaveBeenCalledWith(
      "fleet_bus_8821",
      "user_1",
      expect.any(Object),
    );
    expect(helper.updatePlaybackTimestamp).toHaveBeenCalledWith(
      "fleet_bus_8821",
      "user_1",
      "movie_9",
      1234,
      expect.objectContaining({ collection: "userSessions" }),
    );
    expect(helper.updateWifiStatus).not.toHaveBeenCalled();
  });

  it("lets the newer playback position win", async () => {
    const userSession = session({
      currentPlayback: playback("2026-10-12T09:00:00Z"),
    });
    helper.createSession.mockResolvedValue({
      session: userSession,
      created: false,
    });

    helper.getSession.mockResolvedValue(
      session({ currentPlayback: playback("2026-10-12T10:00:00Z") }),
    );
    await carryGuestState(withCookie(GUEST), "user_1");
    expect(helper.updatePlaybackTimestamp).toHaveBeenCalledTimes(1);

    helper.updatePlaybackTimestamp.mockClear();
    helper.getSession.mockResolvedValue(
      session({ currentPlayback: playback("2026-10-12T08:00:00Z") }),
    );
    await carryGuestState(withCookie(GUEST), "user_1");
    expect(helper.updatePlaybackTimestamp).not.toHaveBeenCalled();
  });

  it("carries the Wi-Fi state when it differs, and leaves it alone when it matches", async () => {
    helper.getSession.mockResolvedValue(session({ wifiStatus: "throttled" }));
    await carryGuestState(withCookie(GUEST), "user_1");
    expect(helper.updateWifiStatus).toHaveBeenCalledWith(
      "fleet_bus_8821",
      "user_1",
      "throttled",
      expect.any(Object),
    );
    expect(helper.updatePlaybackTimestamp).not.toHaveBeenCalled();

    helper.updateWifiStatus.mockClear();
    helper.getSession.mockResolvedValue(session());
    await carryGuestState(withCookie(GUEST), "user_1");
    expect(helper.updateWifiStatus).not.toHaveBeenCalled();
  });

  it("uses the given deployment and the default database name", async () => {
    vi.stubEnv("COSMOS_DATABASE", "");
    delete process.env.COSMOS_DATABASE;
    helper.getSession.mockResolvedValue(undefined);
    await carryGuestState(withCookie(GUEST), "user_1", "fleet_other");

    expect(helper.getSession).toHaveBeenCalledWith(GUEST, "fleet_other", {
      store: "cosmos",
      database: "EntertainmentSystemDB",
      collection: "userSessions",
    });
  });

  it("never throws: a failure is logged and sign-in carries on", async () => {
    helper.getSession.mockRejectedValue(new Error("cosmos down"));
    await expect(
      carryGuestState(withCookie(GUEST), "user_1"),
    ).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalled();

    helper.getSession.mockResolvedValue(session({ wifiStatus: "throttled" }));
    helper.updateWifiStatus.mockRejectedValue(new Error("write failed"));
    await expect(
      carryGuestState(withCookie(GUEST), "user_1"),
    ).resolves.toBeUndefined();
  });
});
