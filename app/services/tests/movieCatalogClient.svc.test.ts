import { beforeEach, describe, expect, it, vi } from "vitest";

const getAdminSettings = vi.hoisted(() => vi.fn());
const defaultSettings = {
  sessionTtlMinutes: 120,
  cacheTtlHours: 1,
  fetchTimeoutEnabled: false,
  fetchTimeoutSeconds: 10,
};
vi.mock("../../lib/admin-settings", () => ({ getAdminSettings }));
vi.mock("../../lib/getBaseUrl", () => ({
  getBaseUrl: () => "http://base",
}));

import {
  clearMoviePageCache,
  fetchMovieRecommendations,
  fetchMoviesByGenre,
  fetchUserRecommendations,
} from "../movieCatalogClient.svc";

const fetchMock = vi.fn();

function jsonResponse(body: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => body } as Response;
}

beforeEach(async () => {
  fetchMock.mockReset();
  getAdminSettings.mockReset().mockResolvedValue(defaultSettings);
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  await clearMoviePageCache();
});

describe("request timeout", () => {
  const enabled = {
    ...defaultSettings,
    fetchTimeoutEnabled: true,
    fetchTimeoutSeconds: 3,
  };
  const hang = (_url: string, init: RequestInit) =>
    new Promise<Response>((_resolve, reject) =>
      init.signal?.addEventListener("abort", () =>
        reject(new Error("aborted")),
      ),
    );

  it("passes an abort signal when timeouts are enabled", async () => {
    getAdminSettings.mockResolvedValue(enabled);
    fetchMock.mockResolvedValue(jsonResponse({ items: [], hasMore: false }));

    await fetchMoviesByGenre("mongo", "Action", 1);
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it("rejects a slow genre request with a timeout message", async () => {
    vi.useFakeTimers();
    try {
      getAdminSettings.mockResolvedValue(enabled);
      fetchMock.mockImplementation(hang);

      const pending = fetchMoviesByGenre("mongo", "Action", 1);
      const assertion = expect(pending).rejects.toThrow(
        "Request timed out after 3s",
      );
      await vi.advanceTimersByTimeAsync(3000);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it("applies the timeout to recommendations and degrades to []", async () => {
    vi.useFakeTimers();
    try {
      getAdminSettings.mockResolvedValue(enabled);
      fetchMock.mockImplementation(hang);

      const user = fetchUserRecommendations("mongo", "u1");
      const movie = fetchMovieRecommendations("mongo", "Drama", "m1");
      await vi.advanceTimersByTimeAsync(3000);
      expect(await user).toEqual([]);
      expect(await movie).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("fetches without a timeout when settings cannot be read", async () => {
    getAdminSettings.mockRejectedValue(new Error("mongo down"));
    fetchMock.mockResolvedValue(jsonResponse([{ id: "m1" }]));

    expect(await fetchUserRecommendations("mongo", "u1")).toEqual([
      { id: "m1" },
    ]);
    expect(fetchMock.mock.calls[0][1].signal).toBeUndefined();
  });
});

describe("fetchMoviesByGenre", () => {
  it("sends the requested store in the headers", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ items: [], hasMore: false }));

    await fetchMoviesByGenre("cosmos", "Action", 2, 5);

    expect(fetchMock).toHaveBeenCalledWith(
      "http://base/api/movies/genre/Action/page/2/size/5?posterOnly=true",
      {
        headers: {
          "X-Data-Store": "cosmos",
          "X-Data-Database": "EntertainmentSystemDB",
          "X-Data-Collection": "movieCatalog",
        },
      },
    );
  });

  it("caches per store and defaults the page size to 15", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ items: [], hasMore: true }));

    await fetchMoviesByGenre("mongo", "Drama", 1);
    await fetchMoviesByGenre("mongo", "Drama", 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toContain("/size/15");

    await fetchMoviesByGenre("cosmos", "Drama", 1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("throws on a failed response and does not cache it", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, false, 500));
    await expect(fetchMoviesByGenre("mongo", "Drama", 1)).rejects.toThrow(
      "Failed to fetch movies: 500",
    );

    fetchMock.mockResolvedValue(jsonResponse({ items: [], hasMore: false }));
    await fetchMoviesByGenre("mongo", "Drama", 1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("fetchUserRecommendations", () => {
  it("uses the users collection on the requested store", async () => {
    fetchMock.mockResolvedValue(jsonResponse([{ id: "m1" }]));

    await expect(fetchUserRecommendations("cosmos", "u 1")).resolves.toEqual([
      { id: "m1" },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://base/api/users/u%201/recommendations",
      {
        headers: {
          "X-Data-Store": "cosmos",
          "X-Data-Database": "EntertainmentSystemDB",
          "X-Data-Collection": "users",
        },
      },
    );
  });

  it("defaults the user id", async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    await fetchUserRecommendations("mongo");
    expect(fetchMock.mock.calls[0][0]).toContain("/users/user_001/");
  });

  it("returns [] on a non-ok response or a thrown error", async () => {
    fetchMock.mockResolvedValue(jsonResponse([], false, 500));
    await expect(fetchUserRecommendations("mongo")).resolves.toEqual([]);

    fetchMock.mockRejectedValue(new Error("down"));
    await expect(fetchUserRecommendations("mongo")).resolves.toEqual([]);
  });
});

describe("fetchMovieRecommendations", () => {
  it("uses the movieCatalog collection on the requested store", async () => {
    fetchMock.mockResolvedValue(jsonResponse([{ movieId: "2", title: "B" }]));

    await expect(
      fetchMovieRecommendations("cosmos", "Sci-Fi", "m/1"),
    ).resolves.toEqual([{ movieId: "2", title: "B" }]);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://base/api/movies/genre/Sci-Fi/m%2F1/recommendations",
      {
        headers: {
          "X-Data-Store": "cosmos",
          "X-Data-Database": "EntertainmentSystemDB",
          "X-Data-Collection": "movieCatalog",
        },
      },
    );
  });

  it("returns [] on a non-ok response or a thrown error", async () => {
    fetchMock.mockResolvedValue(jsonResponse([], false, 404));
    await expect(
      fetchMovieRecommendations("mongo", "Drama", "1"),
    ).resolves.toEqual([]);

    fetchMock.mockRejectedValue(new Error("down"));
    await expect(
      fetchMovieRecommendations("mongo", "Drama", "1"),
    ).resolves.toEqual([]);
  });
});
