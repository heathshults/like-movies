import { beforeEach, describe, expect, it, vi } from "vitest";

const helper = vi.hoisted(() => ({
  createSession: vi.fn(),
  getSession: vi.fn(),
  touchSession: vi.fn(),
  updatePlaybackTimestamp: vi.fn(),
  updateWifiStatus: vi.fn(),
}));
vi.mock("../../lib/dual-db-helper", () => helper);

import {
  createSession,
  getSession,
  touchSession,
  updatePlaybackPosition,
  updateSessionWifiStatus,
} from "../sessionState.svc";

const context = {
  store: "mongo",
  database: "Db",
  collection: "userSessions",
} as const;

beforeEach(() => vi.clearAllMocks());

describe("sessionState.svc", () => {
  it("delegates reads", async () => {
    helper.getSession.mockResolvedValue("s");
    expect(await getSession("user", "fleet", context)).toBe("s");
    expect(helper.getSession).toHaveBeenCalledWith("user", "fleet", context);
  });

  it("maps createSession(userId, deploymentId) onto the helper's argument order", async () => {
    helper.createSession.mockResolvedValue({ session: "s", created: true });
    expect(await createSession("guest_1", "fleet", context)).toEqual({
      session: "s",
      created: true,
    });
    expect(helper.createSession).toHaveBeenCalledWith(
      "fleet",
      "guest_1",
      context,
    );
  });

  it("delegates touch with the helper's argument order", async () => {
    helper.touchSession.mockResolvedValue(true);
    expect(await touchSession("fleet", "guest_1", context)).toBe(true);
    expect(helper.touchSession).toHaveBeenCalledWith(
      "fleet",
      "guest_1",
      context,
    );
  });

  it("delegates the playback and wifi updates", async () => {
    helper.updatePlaybackTimestamp.mockResolvedValue("p");
    helper.updateWifiStatus.mockResolvedValue("w");

    expect(await updatePlaybackPosition("fleet", "u", "m", 3, context)).toBe(
      "p",
    );
    expect(helper.updatePlaybackTimestamp).toHaveBeenCalledWith(
      "fleet",
      "u",
      "m",
      3,
      context,
    );
    expect(
      await updateSessionWifiStatus("fleet", "u", "throttled", context),
    ).toBe("w");
    expect(helper.updateWifiStatus).toHaveBeenCalledWith(
      "fleet",
      "u",
      "throttled",
      context,
    );
  });
});
