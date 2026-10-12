import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getSession = vi.fn();
const createSession = vi.fn();
const touchSession = vi.fn();
const updatePlaybackPosition = vi.fn();
const updateSessionWifiStatus = vi.fn();
vi.mock("@/app/services/sessionState.svc", () => ({
  getSession,
  touchSession,
  createSession,
  updatePlaybackPosition,
  updateSessionWifiStatus,
}));
vi.mock("@/app/lib/data-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/app/lib/data-context")>();
  return { ...actual, getDataContext: vi.fn(actual.getDataContext) };
});

const { GET, POST, PATCH } = await import("../route");
const { getDataContext } = await import("@/app/lib/data-context");

const params = (id: string, deploymentId = "fleet") => ({
  params: Promise.resolve({ deploymentId, id }),
});
const request = (init?: RequestInit & { store?: string }) =>
  new NextRequest("http://localhost/api/sessions/fleet/user", {
    ...init,
    headers: init?.store ? { "x-data-store": init.store } : undefined,
  });
const patch = (body: unknown) =>
  new NextRequest("http://localhost/api/sessions/fleet/user", {
    method: "PATCH",
    body: JSON.stringify(body),
  });

const session = { id: "user", deploymentId: "fleet" };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET", () => {
  it("returns the session or 404", async () => {
    getSession.mockResolvedValueOnce(session);
    expect(await (await GET(request(), params("user"))).json()).toEqual(
      session,
    );

    getSession.mockResolvedValueOnce(undefined);
    expect((await GET(request(), params("user"))).status).toBe(404);
  });

  it("returns 400 for an invalid data context or a failing store", async () => {
    const invalid = await GET(request({ store: "bogus" }), params("user"));
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).error).toMatch(/Data store/);

    getSession.mockRejectedValueOnce("boom");
    const failing = await GET(request(), params("user"));
    expect(await failing.json()).toEqual({ error: "Invalid data context." });
  });
});

describe("POST", () => {
  it("creates a session with 201 and returns an existing one with 200", async () => {
    createSession.mockResolvedValueOnce({ session, created: true });
    const created = await POST(request({ method: "POST" }), params("guest_1"));
    expect(created.status).toBe(201);
    expect(await created.json()).toEqual(session);
    expect(createSession).toHaveBeenCalledWith(
      "guest_1",
      "fleet",
      expect.objectContaining({ collection: "userSessions" }),
    );

    createSession.mockResolvedValueOnce({ session, created: false });
    expect(
      (await POST(request({ method: "POST" }), params("guest_1"))).status,
    ).toBe(200);
  });

  it.each([
    ["session id", params("bad id!")],
    ["deployment id", params("guest_1", "../x")],
    ["empty session id", params("")],
  ])("rejects an invalid %s", async (_name, invalid) => {
    const response = await POST(request({ method: "POST" }), invalid);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid session id." });
    expect(createSession).not.toHaveBeenCalled();
  });

  it("returns 400 for an invalid data context or a failing store", async () => {
    const invalid = await POST(
      request({ method: "POST", store: "bogus" }),
      params("guest_1"),
    );
    expect(invalid.status).toBe(400);

    createSession.mockRejectedValueOnce("boom");
    const failing = await POST(request({ method: "POST" }), params("guest_1"));
    expect(await failing.json()).toEqual({ error: "Invalid data context." });
  });
});

describe("PATCH", () => {
  it("updates the playback position", async () => {
    updatePlaybackPosition.mockResolvedValue(session);
    const response = await PATCH(
      patch({ movieId: "m1", positionSeconds: 12 }),
      params("user"),
    );

    expect(await response.json()).toEqual(session);
    expect(updatePlaybackPosition).toHaveBeenCalledWith(
      "fleet",
      "user",
      "m1",
      12,
      expect.objectContaining({ collection: "userSessions" }),
    );
  });

  it("updates the wifi status", async () => {
    updateSessionWifiStatus.mockResolvedValue(session);
    const response = await PATCH(
      patch({ wifiStatus: "throttled" }),
      params("user"),
    );

    expect(await response.json()).toEqual(session);
    expect(updateSessionWifiStatus).toHaveBeenCalledWith(
      "fleet",
      "user",
      "throttled",
      expect.anything(),
    );
  });

  it("touches a session to keep it alive, or reports it missing", async () => {
    touchSession.mockResolvedValueOnce(true);
    const touched = await PATCH(patch({ touch: true }), params("user"));
    expect(await touched.json()).toEqual({ touched: true });
    expect(touchSession).toHaveBeenCalledWith(
      "fleet",
      "user",
      expect.objectContaining({ collection: "userSessions" }),
    );

    touchSession.mockResolvedValueOnce(false);
    const missing = await PATCH(patch({ touch: true }), params("user"));
    expect(missing.status).toBe(404);
  });

  it("ignores a touch flag that is not exactly true", async () => {
    const response = await PATCH(patch({ touch: "yes" }), params("user"));
    expect(response.status).toBe(400);
    expect(touchSession).not.toHaveBeenCalled();
  });

  it("rejects a body with neither update", async () => {
    const response = await PATCH(patch({}), params("user"));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/Provide \{/);
  });

  it("returns 400 for an invalid data context", async () => {
    const invalid = await PATCH(
      patch({ dataStore: "bogus", wifiStatus: "throttled" }),
      params("user"),
    );
    expect(invalid.status).toBe(400);

    vi.mocked(getDataContext).mockImplementationOnce(() => {
      throw "boom";
    });
    const nonError = await PATCH(
      patch({ wifiStatus: "throttled" }),
      params("user"),
    );
    expect(await nonError.json()).toEqual({ error: "Invalid data context." });
  });
});
